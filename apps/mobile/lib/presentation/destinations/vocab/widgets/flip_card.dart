import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Thẻ từ vựng lật 3D (public, dùng chung cho O2 học thẻ và O3b bài học hằng ngày).
///
/// Chạm vào thẻ để lật. Mỗi từ nên truyền `key: ValueKey(cardId)` để thẻ mới
/// luôn bắt đầu ở mặt trước.
///
/// Tham số:
/// - [word]: từ tiếng Anh, hiện to ở mặt trước. Bắt buộc.
/// - [ipa]: phiên âm, vd `/ˈæp.əl/`. Bỏ trống thì ẩn.
/// - [pos]: từ loại (noun, verb...). Bỏ trống thì ẩn.
/// - [cefr]: cấp độ A1..C2, hiện dạng chip góc trên. Bỏ trống thì ẩn.
/// - [meaningVi]: nghĩa tiếng Việt, mặt sau. Bắt buộc.
/// - [example]: câu ví dụ tiếng Anh, mặt sau. Bỏ trống thì ẩn.
/// - [enableTts]: hiện nút loa đọc [word] bằng `flutter_tts` (en-US). Mặc định `true`.
/// - [onFlipChanged]: gọi mỗi lần lật, `true` khi đang ở mặt sau.
/// - [height]: chiều cao thẻ, mặc định 320.
///
/// Đổi tham số thì báo người dùng widget ở `daily/` (O3b).
class FlipCard extends StatefulWidget {
  final String word;
  final String ipa;
  final String pos;
  final String cefr;
  final String meaningVi;
  final String example;
  final bool enableTts;
  final ValueChanged<bool>? onFlipChanged;
  final double height;

  const FlipCard({
    super.key,
    required this.word,
    required this.meaningVi,
    this.ipa = '',
    this.pos = '',
    this.cefr = '',
    this.example = '',
    this.enableTts = true,
    this.onFlipChanged,
    this.height = 320,
  });

  @override
  State<FlipCard> createState() => _FlipCardState();
}

class _FlipCardState extends State<FlipCard>
    with SingleTickerProviderStateMixin {
  static final FlutterTts _tts = FlutterTts();

  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 450),
  );
  late final Animation<double> _angle = CurvedAnimation(
    parent: _controller,
    curve: Curves.easeInOutCubic,
  ).drive(Tween(begin: 0, end: math.pi));

  bool get _showingBack => _controller.value >= 0.5;

  void _flip() {
    final toBack = _controller.status != AnimationStatus.completed &&
        _controller.status != AnimationStatus.forward;
    toBack ? _controller.forward() : _controller.reverse();
    widget.onFlipChanged?.call(toBack);
  }

  Future<void> _speak() async {
    // flutter_tts không có bản Linux. ponytail: cần espeak-ng trên máy; máy không có thì im lặng.
    if (Platform.isLinux) {
      await Process.run('espeak-ng', ['-v', 'en-us', '-s', '140', widget.word])
          .catchError((_) => ProcessResult(0, 1, '', ''));
      return;
    }
    await _tts.setLanguage('en-US');
    await _tts.setSpeechRate(0.45);
    await _tts.speak(widget.word);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Thẻ ${widget.word}, chạm để lật',
      child: GestureDetector(
        onTap: _flip,
        child: AnimatedBuilder(
          animation: _angle,
          builder: (context, _) {
            final back = _showingBack;
            return Transform(
              alignment: Alignment.center,
              transform: Matrix4.identity()
                ..setEntry(3, 2, 0.0012)
                ..rotateY(_angle.value),
              child: back
                  ? Transform(
                      alignment: Alignment.center,
                      transform: Matrix4.rotationY(math.pi),
                      child: _face(context, back: true),
                    )
                  : _face(context, back: false),
            );
          },
        ),
      ),
    );
  }

  Widget _face(BuildContext context, {required bool back}) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final bg = back ? colors.secondaryContainer : colors.primaryContainer;
    final fg = back ? colors.onSecondaryContainer : colors.onPrimaryContainer;

    return SizedBox(
      height: widget.height,
      width: double.infinity,
      child: Card(
        elevation: 3,
        color: bg,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Stack(
          children: [
            if (!back && widget.cefr.isNotEmpty)
              Positioned(
                top: 14,
                left: 14,
                child: Chip(
                  visualDensity: VisualDensity.compact,
                  label: Text(widget.cefr),
                  labelStyle: theme.textTheme.labelMedium
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
              ),
            if (widget.enableTts)
              Positioned(
                top: 6,
                right: 6,
                child: IconButton(
                  tooltip: 'Phát âm',
                  icon: Icon(Icons.volume_up_rounded, color: fg),
                  onPressed: _speak,
                ),
              ),
            Center(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 48, 24, 32),
                child: SingleChildScrollView(
                  child:
                      back ? _backContent(theme, fg) : _frontContent(theme, fg),
                ),
              ),
            ),
            Positioned(
              bottom: 12,
              left: 0,
              right: 0,
              child: Text(
                back ? 'Chạm để xem từ' : 'Chạm để xem nghĩa',
                textAlign: TextAlign.center,
                style: theme.textTheme.labelSmall
                    ?.copyWith(color: fg.withValues(alpha: 0.6)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _frontContent(ThemeData theme, Color fg) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          widget.word,
          textAlign: TextAlign.center,
          style: theme.textTheme.displaySmall
              ?.copyWith(fontWeight: FontWeight.w700, color: fg),
        ),
        if (widget.ipa.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(widget.ipa,
              style: theme.textTheme.titleMedium?.copyWith(color: fg)),
        ],
        if (widget.pos.isNotEmpty) ...[
          const SizedBox(height: 6),
          Text(
            widget.pos,
            style: theme.textTheme.bodyMedium?.copyWith(
              fontStyle: FontStyle.italic,
              color: fg.withValues(alpha: 0.75),
            ),
          ),
        ],
      ],
    );
  }

  Widget _backContent(ThemeData theme, Color fg) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          widget.meaningVi,
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineSmall
              ?.copyWith(fontWeight: FontWeight.w600, color: fg),
        ),
        if (widget.example.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(
            '“${widget.example}”',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyLarge
                ?.copyWith(fontStyle: FontStyle.italic, color: fg),
          ),
        ],
      ],
    );
  }
}
