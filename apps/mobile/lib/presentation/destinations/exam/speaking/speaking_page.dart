import 'dart:async';
import 'dart:io';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';
import 'package:just_audio/just_audio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';

/// Backend chấm tối đa 130 giây; Part 2 IELTS nói 2 phút.
const speakSec = 120;
const prepSec = 60;

/// ponytail: đề mẫu cục bộ; khi API đề của Hiệp (H1) xong thì load theo `testId`.
const _sampleQuestion =
    'Describe a place in your hometown that you like to visit. You should say where it is, what you do there, who you go with, and explain why you like it.';

// permission_handler không có Linux/Windows; just_audio không có Linux/Windows.
// ponytail: desktop bỏ "Nghe lại"; thêm just_audio_media_kit nếu cần phát lại trên desktop.
final _mobile = Platform.isAndroid || Platform.isIOS;
final _canPlay = _mobile || Platform.isMacOS;

enum _Phase { idle, prep, recording, recorded }

@RoutePage()
class SpeakingPage extends StatefulWidget {
  final String testId;
  const SpeakingPage({
    super.key,
    @PathParam('testId') required this.testId,
  });

  @override
  State<SpeakingPage> createState() => _SpeakingPageState();
}

class _SpeakingPageState extends State<SpeakingPage> {
  final _recorder = AudioRecorder();
  final _player = AudioPlayer();
  final _levels = <double>[];
  StreamSubscription<Amplitude>? _ampSub;
  Timer? _ticker;
  _Phase _phase = _Phase.idle;
  int _sec = 0;
  String? _path;
  String _mode = 'casual';
  String _lang = 'vi';
  bool _grading = false;
  String? _error;

  @override
  void dispose() {
    _ticker?.cancel();
    _ampSub?.cancel();
    _recorder.dispose();
    if (_canPlay) _player.dispose();
    super.dispose();
  }

  Future<bool> _ensureMic() async {
    if (!_mobile) {
      if (await _recorder.hasPermission()) return true;
      if (mounted) setState(() => _error = 'Không truy cập được micro.');
      return false;
    }
    final status = await Permission.microphone.request();
    if (status.isGranted) return true;
    if (!mounted) return false;
    if (status.isPermanentlyDenied) {
      final open = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Cần quyền micro'),
          content: const Text(
              'Bạn đã chặn quyền micro. Mở Cài đặt để cấp quyền và ghi âm bài nói.'),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(c, false),
                child: const Text('Huỷ')),
            FilledButton(
                onPressed: () => Navigator.pop(c, true),
                child: const Text('Mở Cài đặt')),
          ],
        ),
      );
      if (open == true) await openAppSettings();
    } else {
      setState(() => _error = 'Cần quyền micro để ghi âm.');
    }
    return false;
  }

  Future<void> _startPrep({bool skip = false}) async {
    if (!await _ensureMic()) return;
    if (_canPlay) await _player.stop();
    setState(() {
      _error = null;
      _phase = _Phase.prep;
      _sec = prepSec;
    });
    if (skip) return _startRecording();
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_sec <= 1) {
        _startRecording();
      } else {
        setState(() => _sec--);
      }
    });
  }

  Future<void> _startRecording() async {
    _ticker?.cancel();
    final dir = await getTemporaryDirectory();
    final path = '${dir.path}/speaking-${widget.testId}.wav';
    try {
      // Azure cần WAV PCM 16 kHz mono => ghi thẳng, backend không phải convert.
      await _recorder.start(
        const RecordConfig(
            encoder: AudioEncoder.wav, sampleRate: 16000, numChannels: 1),
        path: path,
      );
    } catch (e) {
      if (mounted) {
        setState(() {
          _phase = _Phase.idle;
          _error = 'Không ghi âm được: $e';
        });
      }
      return;
    }
    _levels.clear();
    _ampSub = _recorder
        .onAmplitudeChanged(const Duration(milliseconds: 100))
        .listen((a) => setState(() {
              // dBFS -60..0 => 0..1
              _levels.add(((a.current + 60) / 60).clamp(0.02, 1.0));
              if (_levels.length > 80) _levels.removeAt(0);
            }));
    setState(() {
      _phase = _Phase.recording;
      _sec = 0;
    });
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_sec + 1 >= speakSec) {
        _stopRecording();
      } else {
        setState(() => _sec++);
      }
    });
  }

  Future<void> _stopRecording() async {
    _ticker?.cancel();
    await _ampSub?.cancel();
    _ampSub = null;
    final path = await _recorder.stop();
    if (!mounted) return;
    setState(() {
      _path = path;
      _phase = path == null ? _Phase.idle : _Phase.recorded;
      if (path == null) _error = 'Ghi âm thất bại, thử lại.';
    });
    if (path != null && _canPlay) await _player.setFilePath(path);
  }

  Future<void> _submit() async {
    final path = _path;
    if (path == null) return;
    if (_canPlay) await _player.stop();
    setState(() {
      _grading = true;
      _error = null;
    });
    try {
      final grade = await GetIt.I<GradingRemoteService>().gradeSpeaking(
        wavPath: path,
        questionText: _sampleQuestion,
        mode: _mode,
        explainLang: _lang,
      );
      unawaited(File(path).delete().catchError((_) => File(path)));
      if (!mounted) return;
      final id = GetIt.I<GradingResultStore>().put(grade);
      await context.router.replace(SpeakingResultRoute(attemptId: id));
    } on GradingFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  String _clock(int s) =>
      '${(s ~/ 60).toString().padLeft(2, '0')}:${(s % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final busy = _grading || _phase == _Phase.recording;
    return PopScope(
      canPop: !busy,
      child: Scaffold(
        appBar: AppBar(title: const Text('Speaking')),
        body: Stack(children: [
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child:
                      Text(_sampleQuestion, style: theme.textTheme.bodyLarge),
                ),
              ),
              const SizedBox(height: 12),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(
                      value: 'casual',
                      label: Text('Nghe hiểu được'),
                      icon: Icon(Icons.record_voice_over_outlined)),
                  ButtonSegment(
                      value: 'strict',
                      label: Text('Chuẩn phát âm'),
                      icon: Icon(Icons.spatial_audio_off)),
                ],
                selected: {_mode},
                onSelectionChanged:
                    busy ? null : (s) => setState(() => _mode = s.first),
              ),
              const SizedBox(height: 8),
              ExplainLangToggle(
                  value: _lang,
                  onChanged: busy ? null : (v) => setState(() => _lang = v)),
              const SizedBox(height: 24),
              _buildRecorder(theme),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Semantics(
                  liveRegion: true,
                  child: Text(_error!,
                      textAlign: TextAlign.center,
                      style: TextStyle(color: theme.colorScheme.error)),
                ),
              ],
            ],
          ),
          if (_grading) const GradingOverlay(),
        ]),
      ),
    );
  }

  Widget _buildRecorder(ThemeData theme) {
    switch (_phase) {
      case _Phase.idle:
        return Column(children: [
          FilledButton.icon(
            onPressed: _startPrep,
            icon: const Icon(Icons.timer_outlined),
            label: const Text('Bắt đầu (chuẩn bị ${prepSec}s)'),
          ),
          TextButton(
            onPressed: () => _startPrep(skip: true),
            child: const Text('Bỏ qua chuẩn bị, ghi âm ngay'),
          ),
        ]);
      case _Phase.prep:
        return Column(children: [
          Text('Chuẩn bị', style: theme.textTheme.titleMedium),
          Text(_clock(_sec), style: theme.textTheme.displayMedium),
          FilledButton.icon(
            onPressed: _startRecording,
            icon: const Icon(Icons.mic),
            label: const Text('Ghi âm ngay'),
          ),
        ]);
      case _Phase.recording:
        return Column(children: [
          Semantics(
            label: 'Đang ghi âm, $_sec giây',
            excludeSemantics: true,
            child: Text('${_clock(_sec)} / ${_clock(speakSec)}',
                style: theme.textTheme.headlineMedium
                    ?.copyWith(color: theme.colorScheme.error)),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 64,
            child: CustomPaint(
              size: Size.infinite,
              painter: _WavePainter(_levels, theme.colorScheme.primary),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            style: FilledButton.styleFrom(
                backgroundColor: theme.colorScheme.error),
            onPressed: _stopRecording,
            icon: const Icon(Icons.stop),
            label: const Text('Dừng'),
          ),
        ]);
      case _Phase.recorded:
        return Column(children: [
          Text('Đã ghi ${_clock(_sec + 1)}',
              style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          if (_canPlay)
            StreamBuilder<PlayerState>(
              stream: _player.playerStateStream,
              builder: (_, snap) {
                final playing = snap.data?.playing ?? false;
                final done =
                    snap.data?.processingState == ProcessingState.completed;
                return OutlinedButton.icon(
                  onPressed: () async {
                    if (playing && !done) {
                      await _player.pause();
                    } else {
                      if (done) await _player.seek(Duration.zero);
                      unawaited(_player.play());
                    }
                  },
                  icon: Icon(playing && !done ? Icons.pause : Icons.play_arrow),
                  label: Text(playing && !done ? 'Tạm dừng' : 'Nghe lại'),
                );
              },
            ),
          const SizedBox(height: 8),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            TextButton.icon(
              onPressed: _grading ? null : () => _startPrep(skip: true),
              icon: const Icon(Icons.refresh),
              label: const Text('Ghi lại'),
            ),
            const SizedBox(width: 8),
            FilledButton.icon(
              onPressed: _grading ? null : _submit,
              icon: const Icon(Icons.auto_awesome),
              label: const Text('Nộp & chấm'),
            ),
          ]),
        ]);
    }
  }
}

class _WavePainter extends CustomPainter {
  final List<double> levels;
  final Color color;
  _WavePainter(this.levels, this.color);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    const gap = 5.0;
    final maxBars = (size.width / gap).floor();
    final bars = levels.length > maxBars
        ? levels.sublist(levels.length - maxBars)
        : levels;
    final mid = size.height / 2;
    for (var i = 0; i < bars.length; i++) {
      final x = size.width - (bars.length - i) * gap;
      final h = bars[i] * mid;
      canvas.drawLine(Offset(x, mid - h), Offset(x, mid + h), paint);
    }
  }

  @override
  bool shouldRepaint(_WavePainter old) => true;
}
