import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/services/exam/exam_service.dart';
import 'package:flutter_template/presentation/destinations/exam/common_rl/exam_session_view.dart';
import 'package:just_audio/just_audio.dart';

@RoutePage()
class ListeningPage extends StatefulWidget {
  final String testId;
  const ListeningPage({
    super.key,
    @PathParam('testId') required this.testId,
  });

  @override
  State<ListeningPage> createState() => _ListeningPageState();
}

class _ListeningPageState extends State<ListeningPage> {
  final _player = AudioPlayer();

  @override
  void dispose() {
    _player.dispose();
    super.dispose();
  }

  /// Tải trước toàn bộ audio các section; đồng hồ chỉ chạy sau bước này.
  Future<void> _prepare(TestDetail test) async {
    if (_player.audioSource != null) return;
    final service = ExamService();
    final urls = [
      for (final s in test.sections)
        if (s.audioUrl != null && s.audioUrl!.isNotEmpty)
          service.absoluteUrl(s.audioUrl!),
    ];
    if (urls.isEmpty) throw const ExamFailure('Đề này chưa có file nghe.');
    try {
      await _player.setAudioSource(ConcatenatingAudioSource(children: [
        for (final u in urls) AudioSource.uri(Uri.parse(u)),
      ]));
    } catch (_) {
      throw const ExamFailure(
          'Không tải được file nghe. Kiểm tra mạng và thử lại.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ExamSessionView(
      testId: widget.testId,
      title: 'Listening',
      materialLabel: 'Audio',
      materialIcon: Icons.headphones_rounded,
      pinMaterialOnPhone: true,
      prepare: _prepare,
      preparingMessage:
          'Đang tải audio...\nĐồng hồ sẽ bắt đầu sau khi tải xong.',
      materialBuilder: (context, test, _, practice) =>
          _AudioPanel(player: _player, practice: practice),
    );
  }
}

/// Thi: chỉ phát 1 lần, không tua/dừng. Luyện: tua + tốc độ 0.75/1/1.25.
// ponytail: "đã phát" chỉ nhớ trong phiên; kill app có thể nghe lại. Lưu prefs nếu cần chặt.
class _AudioPanel extends StatefulWidget {
  final AudioPlayer player;
  final bool practice;
  const _AudioPanel({required this.player, required this.practice});

  @override
  State<_AudioPanel> createState() => _AudioPanelState();
}

class _AudioPanelState extends State<_AudioPanel> {
  static const _speeds = [0.75, 1.0, 1.25];

  AudioPlayer get _p => widget.player;

  @override
  void didUpdateWidget(_AudioPanel old) {
    super.didUpdateWidget(old);
    if (!widget.practice && _p.speed != 1.0) _p.setSpeed(1.0);
  }

  Future<void> _seek(Duration d) async {
    // ConcatenatingAudioSource: tua trong phạm vi cả playlist.
    final seq = _p.sequence ?? const [];
    var offset = Duration.zero;
    for (var i = 0; i < seq.length; i++) {
      final len = seq[i].duration ?? Duration.zero;
      if (d < offset + len || i == seq.length - 1) {
        await _p.seek(d - offset, index: i);
        return;
      }
      offset += len;
    }
  }

  Duration _globalPosition(Duration pos) {
    final seq = _p.sequence ?? const [];
    var offset = Duration.zero;
    for (var i = 0; i < (_p.currentIndex ?? 0) && i < seq.length; i++) {
      offset += seq[i].duration ?? Duration.zero;
    }
    return offset + pos;
  }

  Duration get _totalDuration {
    final seq = _p.sequence ?? const [];
    final sum = seq.fold<Duration>(
        Duration.zero, (a, s) => a + (s.duration ?? Duration.zero));
    return sum == Duration.zero ? (_p.duration ?? Duration.zero) : sum;
  }

  String _fmt(Duration d) =>
      '${d.inMinutes.toString().padLeft(2, '0')}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return StreamBuilder<PlayerState>(
      stream: _p.playerStateStream,
      builder: (context, snap) {
        final state = snap.data ?? _p.playerState;
        final completed = state.processingState == ProcessingState.completed;
        final buffering = state.processingState == ProcessingState.buffering ||
            state.processingState == ProcessingState.loading;
        final started = _p.position > Duration.zero || completed;
        return Card(
          margin: const EdgeInsets.all(12),
          elevation: 0,
          color: cs.secondaryContainer,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Row(children: [
                _playButton(state, completed, buffering, started),
                const SizedBox(width: 12),
                Expanded(
                  child: StreamBuilder<Duration>(
                    stream: _p.positionStream,
                    builder: (context, _) {
                      final total = _totalDuration;
                      final pos =
                          completed ? total : _globalPosition(_p.position);
                      final max = total.inMilliseconds.toDouble();
                      final value = pos.inMilliseconds.clamp(0, max).toDouble();
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (widget.practice && max > 0)
                            Slider(
                              value: value,
                              max: max,
                              onChanged: (v) =>
                                  _seek(Duration(milliseconds: v.round())),
                            )
                          else
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: LinearProgressIndicator(
                                  value: max > 0 ? value / max : null,
                                  minHeight: 6,
                                ),
                              ),
                            ),
                          Text('${_fmt(pos)} / ${_fmt(total)}',
                              textAlign: TextAlign.end,
                              style: theme.textTheme.bodySmall
                                  ?.copyWith(color: cs.onSecondaryContainer)),
                        ],
                      );
                    },
                  ),
                ),
              ]),
              const SizedBox(height: 4),
              if (widget.practice)
                Row(children: [
                  Text('Tốc độ',
                      style: theme.textTheme.labelMedium
                          ?.copyWith(color: cs.onSecondaryContainer)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: SegmentedButton<double>(
                      showSelectedIcon: false,
                      segments: [
                        for (final s in _speeds)
                          ButtonSegment(value: s, label: Text('${s}x')),
                      ],
                      selected: {_p.speed},
                      onSelectionChanged: (v) =>
                          setState(() => _p.setSpeed(v.first)),
                    ),
                  ),
                ])
              else
                Text(
                  completed
                      ? 'Audio đã phát xong.'
                      : started
                          ? 'Chế độ thi: audio phát 1 lần, không tua.'
                          : 'Chế độ thi: audio chỉ phát 1 lần. Bấm phát khi sẵn sàng.',
                  style: theme.textTheme.bodySmall
                      ?.copyWith(color: cs.onSecondaryContainer),
                ),
            ]),
          ),
        );
      },
    );
  }

  Widget _playButton(
      PlayerState state, bool completed, bool buffering, bool started) {
    if (buffering) {
      return const SizedBox.square(
          dimension: 48,
          child: Padding(
            padding: EdgeInsets.all(12),
            child: CircularProgressIndicator(strokeWidth: 2.5),
          ));
    }
    if (widget.practice) {
      final playing = state.playing && !completed;
      return IconButton.filled(
        iconSize: 32,
        tooltip: playing ? 'Tạm dừng' : 'Phát',
        onPressed: () async {
          if (playing) return _p.pause();
          if (completed) await _p.seek(Duration.zero, index: 0);
          await _p.play();
        },
        icon: Icon(playing ? Icons.pause_rounded : Icons.play_arrow_rounded),
      );
    }
    // Thi: không dừng, không phát lại sau khi xong (bị dừng giữa chừng thì cho phát tiếp).
    return IconButton.filled(
      iconSize: 32,
      tooltip: started ? 'Phát tiếp' : 'Phát',
      onPressed: completed || state.playing ? null : _p.play,
      icon: Icon(completed
          ? Icons.check_rounded
          : state.playing
              ? Icons.graphic_eq_rounded
              : Icons.play_arrow_rounded),
    );
  }
}
