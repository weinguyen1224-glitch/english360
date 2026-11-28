import 'dart:async';
import 'dart:io';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/exam_attempt_service.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';
import 'package:just_audio/just_audio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Backend chấm tối đa 130 giây; Part 2 IELTS nói 2 phút.
const speakSec = 120;
const prepSec = 60;

/// Đề mẫu cục bộ cho `testId == 'sample'`.
const _sampleQuestion =
    'Describe a place in your hometown that you like to visit. You should say where it is, what you do there, who you go with, and explain why you like it.';

// permission_handler không có Linux/Windows. just_audio phát trên Linux qua just_audio_media_kit.
// ponytail: Windows bỏ "Nghe lại"; thêm media_kit_libs_windows + bật windows trong app.dart nếu cần.
final _mobile = Platform.isAndroid || Platform.isIOS;
final _canPlay = !Platform.isWindows;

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
  String _lang = GetIt.I<SharedPreferences>()
          .getString(UserSettingsStore.keyExplainLang) ??
      'vi';
  bool _grading = false;
  String? _error;

  final _attempts = ExamAttemptService();
  List<ExamQuestion> _questions = const [
    ExamQuestion(
        id: 'sample',
        type: 'speaking',
        prompt: _sampleQuestion,
        part: 2,
        prepSec: prepSec,
        speakSec: speakSec),
  ];
  int _qIndex = 0;
  final _done = <String>{};
  String? _attemptId;
  String _title = 'Speaking';
  bool _loading = false;
  String? _loadError;

  bool get _isSample => widget.testId == 'sample';
  ExamQuestion get _q => _questions[_qIndex];
  int get _prepSec => _q.prepSec ?? 0;
  // Backend chấm tối đa 130 giây => kẹp về [10, speakSec].
  int get _speakSec => (_q.speakSec ?? speakSec).clamp(10, speakSec);
  bool get _isLast => _qIndex == _questions.length - 1;

  @override
  void initState() {
    super.initState();
    if (!_isSample) _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final test = await _attempts.fetchTest(widget.testId);
      final attempt = await _attempts.start(widget.testId);
      final qs = test.questions.where((q) => q.type == 'speaking').toList();
      if (qs.isEmpty) throw const GradingFailure('Đề này không có câu nói.');
      final done = {
        for (final i in attempt.items)
          if (i.graded) i.questionId,
      };
      if (!mounted) return;
      setState(() {
        _questions = qs;
        _title = test.title;
        _attemptId = attempt.id;
        _done
          ..clear()
          ..addAll(done);
        // Làm tiếp từ câu đầu tiên chưa chấm.
        final next = qs.indexWhere((q) => !done.contains(q.id));
        _qIndex = next < 0 ? qs.length - 1 : next;
        _loading = false;
      });
    } on GradingFailure catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e.message;
        });
      }
    }
  }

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
      _sec = _prepSec;
    });
    if (skip || _prepSec == 0) return _startRecording();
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
    final path = '${dir.path}/speaking-${widget.testId}-${_q.id}.wav';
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
      if (_sec + 1 >= _speakSec) {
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
      final attemptId = _attemptId;
      if (attemptId == null) {
        final grade = await GetIt.I<GradingRemoteService>().gradeSpeaking(
          wavPath: path,
          questionText: _q.prompt,
          mode: _mode,
          explainLang: _lang,
        );
        unawaited(File(path).delete().catchError((_) => File(path)));
        if (!mounted) return;
        final id = GetIt.I<GradingResultStore>().put(grade);
        await context.router.replace(SpeakingResultRoute(attemptId: id));
        return;
      }
      final res = await _attempts.uploadSpeaking(
        attemptId: attemptId,
        questionId: _q.id,
        wavPath: path,
        mode: _mode,
        explainLang: _lang,
      );
      unawaited(File(path).delete().catchError((_) => File(path)));
      _done.add(_q.id);
      if (!mounted) return;
      if (_isLast) {
        await _finish();
      } else {
        final band = res['overall'];
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(band is num
              ? 'Câu ${_qIndex + 1}: band ${formatBand(band.toDouble())}. Sang câu ${_qIndex + 2}.'
              : 'Đã lưu câu ${_qIndex + 1}. Sang câu ${_qIndex + 2}.'),
        ));
        setState(() {
          _qIndex++;
          _phase = _Phase.idle;
          _path = null;
          _sec = 0;
        });
      }
    } catch (e) {
      _showError(e);
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  /// Nộp attempt (câu chưa ghi âm tính 0) rồi sang màn kết quả.
  Future<void> _finish() async {
    final attemptId = _attemptId!;
    final missing = _questions.length - _done.length;
    if (missing > 0) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Nộp bài?'),
          content:
              Text('Còn $missing câu chưa ghi âm, các câu này sẽ tính 0 điểm.'),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(c, false),
                child: const Text('Làm tiếp')),
            FilledButton(
                onPressed: () => Navigator.pop(c, true),
                child: const Text('Nộp bài')),
          ],
        ),
      );
      if (ok != true) return;
    }
    setState(() {
      _grading = true;
      _error = null;
    });
    try {
      await _attempts.submit(attemptId, _lang);
      if (!mounted) return;
      await context.router.replace(SpeakingResultRoute(attemptId: attemptId));
    } catch (e) {
      _showError(e);
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  /// Lỗi chấm trước đây chỉ là dòng chữ đỏ nhỏ, lỗi khác GradingFailure bị nuốt hẳn.
  void _showError(Object e) {
    if (!mounted) return;
    final msg = e is GradingFailure ? e.message : 'Lỗi hiển thị kết quả: $e';
    debugPrint('Speaking submit error: $e');
    setState(() => _error = msg);
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg),
      backgroundColor: Theme.of(context).colorScheme.error,
    ));
  }

  String _clock(int s) =>
      '${(s ~/ 60).toString().padLeft(2, '0')}:${(s % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_loading || _loadError != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Speaking')),
        body: Center(
          child: _loading
              ? const CircularProgressIndicator()
              : Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.error_outline, size: 48),
                    const SizedBox(height: 12),
                    Text(_loadError!, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: _load,
                      icon: const Icon(Icons.refresh),
                      label: const Text('Thử lại'),
                    ),
                  ]),
                ),
        ),
      );
    }
    final busy = _grading || _phase == _Phase.recording;
    final multi = _questions.length > 1;
    return PopScope(
      canPop: !busy,
      child: Scaffold(
        appBar: AppBar(
          title: Text(_title, overflow: TextOverflow.ellipsis),
          actions: [
            if (_attemptId != null && _done.isNotEmpty)
              TextButton(
                onPressed: busy ? null : _finish,
                child: const Text('Nộp bài'),
              ),
          ],
          bottom: multi
              ? PreferredSize(
                  preferredSize: const Size.fromHeight(4),
                  child: LinearProgressIndicator(
                      value: _done.length / _questions.length),
                )
              : null,
        ),
        body: Stack(children: [
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (!_isSample)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Wrap(spacing: 8, runSpacing: 4, children: [
                    if (multi)
                      Chip(
                          label:
                              Text('Câu ${_qIndex + 1}/${_questions.length}')),
                    if (_q.part != null) Chip(label: Text('Part ${_q.part}')),
                    Chip(
                      avatar: const Icon(Icons.mic_none, size: 18),
                      label: Text('Tối đa ${_clock(_speakSec)}'),
                    ),
                    if (_prepSec > 0)
                      Chip(
                        avatar: const Icon(Icons.timer_outlined, size: 18),
                        label: Text('Chuẩn bị ${_prepSec}s'),
                      ),
                  ]),
                ),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text(_q.prompt, style: theme.textTheme.bodyLarge),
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
        if (_prepSec == 0) {
          return Column(children: [
            FilledButton.icon(
              onPressed: () => _startPrep(skip: true),
              icon: const Icon(Icons.mic),
              label: const Text('Bắt đầu ghi âm'),
            ),
          ]);
        }
        return Column(children: [
          FilledButton.icon(
            onPressed: _startPrep,
            icon: const Icon(Icons.timer_outlined),
            label: Text('Bắt đầu (chuẩn bị ${_prepSec}s)'),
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
            child: Text('${_clock(_sec)} / ${_clock(_speakSec)}',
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
              label: Text(_attemptId == null || _isLast
                  ? 'Nộp & chấm'
                  : 'Chấm & câu tiếp'),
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
