import 'package:flutter/material.dart';
import 'package:flutter_template/services/exam/exam_models.dart';

const tfngOptions = ['TRUE', 'FALSE', 'NOT GIVEN'];

/// Thẻ một câu hỏi: số câu, đề, nút đánh dấu, gợi ý (chế độ luyện), ô trả lời.
class QuestionCard extends StatelessWidget {
  final Question question;
  final String? value;
  final ValueChanged<String> onChanged;
  final bool flagged;
  final VoidCallback onToggleFlag;

  /// null = ẩn nút gợi ý (chế độ thi).
  final VoidCallback? onHint;
  final List<String> hints;
  final bool hintLoading;
  final bool enabled;

  const QuestionCard({
    super.key,
    required this.question,
    required this.value,
    required this.onChanged,
    required this.flagged,
    required this.onToggleFlag,
    this.onHint,
    this.hints = const [],
    this.hintLoading = false,
    this.enabled = true,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final answered = value != null && value!.isNotEmpty;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: flagged ? cs.tertiary : cs.outlineVariant,
          width: flagged ? 1.5 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              CircleAvatar(
                radius: 15,
                backgroundColor:
                    answered ? cs.primary : cs.surfaceContainerHighest,
                child: Text('${question.number}',
                    style: theme.textTheme.labelMedium?.copyWith(
                        color: answered ? cs.onPrimary : cs.onSurfaceVariant,
                        fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(_typeLabel(question.type),
                    style: theme.textTheme.labelMedium
                        ?.copyWith(color: cs.onSurfaceVariant)),
              ),
              if (onHint != null)
                hintLoading
                    ? const Padding(
                        padding: EdgeInsets.all(12),
                        child: SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(strokeWidth: 2)),
                      )
                    : IconButton(
                        tooltip: hints.length >= 2
                            ? 'Đã dùng hết gợi ý'
                            : 'Gợi ý mức ${hints.length + 1}',
                        onPressed: hints.length >= 2 ? null : onHint,
                        icon: Icon(Icons.lightbulb_outline_rounded,
                            color:
                                hints.length >= 2 ? null : Colors.amber[700]),
                      ),
              IconButton(
                tooltip: flagged ? 'Bỏ đánh dấu' : 'Đánh dấu xem lại',
                onPressed: onToggleFlag,
                isSelected: flagged,
                selectedIcon: Icon(Icons.flag_rounded, color: cs.tertiary),
                icon: const Icon(Icons.outlined_flag_rounded),
              ),
            ]),
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: Text(question.prompt, style: theme.textTheme.bodyLarge),
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              alignment: Alignment.topCenter,
              child: Column(
                children: [
                  for (var i = 0; i < hints.length; i++)
                    Container(
                      margin: const EdgeInsets.only(top: 10, right: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.amber.withValues(alpha: .15),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(Icons.lightbulb_rounded,
                              size: 18, color: Colors.amber[800]),
                          const SizedBox(width: 8),
                          Expanded(child: Text('Gợi ý ${i + 1}: ${hints[i]}')),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: _input(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _input() {
    switch (question.type) {
      case 'mcq':
        return ChoiceAnswer(
            options: question.options,
            value: value,
            onChanged: enabled ? onChanged : null);
      case 'tfng':
        return ChoiceAnswer(
            options: question.options.isEmpty ? tfngOptions : question.options,
            value: value,
            compact: true,
            onChanged: enabled ? onChanged : null);
      case 'matching':
        return MatchingAnswer(
            options: question.options,
            value: value,
            onChanged: enabled ? onChanged : null);
      default:
        return FillAnswer(
            key: ValueKey(question.id),
            value: value ?? '',
            onChanged: enabled ? onChanged : null);
    }
  }
}

String _typeLabel(String type) => switch (type) {
      'mcq' => 'Chọn một đáp án',
      'tfng' => 'True / False / Not Given',
      'matching' => 'Nối thông tin',
      'fill' => 'Điền vào chỗ trống',
      _ => type,
    };

/// mcq (danh sách) và tfng (chip ngang).
class ChoiceAnswer extends StatelessWidget {
  final List<String> options;
  final String? value;
  final ValueChanged<String>? onChanged;
  final bool compact;

  const ChoiceAnswer({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (compact) {
      return Wrap(spacing: 8, runSpacing: 8, children: [
        for (final o in options)
          ChoiceChip(
            label: Text(o),
            selected: value == o,
            onSelected: onChanged == null ? null : (_) => onChanged!(o),
          ),
      ]);
    }
    return Column(children: [
      for (var i = 0; i < options.length; i++)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
            decoration: BoxDecoration(
              color: value == options[i]
                  ? cs.primaryContainer
                  : cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(12),
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: onChanged == null ? null : () => onChanged!(options[i]),
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  child: Row(children: [
                    CircleAvatar(
                      radius: 13,
                      backgroundColor:
                          value == options[i] ? cs.primary : cs.surface,
                      child: Text(String.fromCharCode(65 + i),
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: value == options[i]
                                  ? cs.onPrimary
                                  : cs.onSurfaceVariant)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(child: Text(options[i])),
                  ]),
                ),
              ),
            ),
          ),
        ),
    ]);
  }
}

class MatchingAnswer extends StatelessWidget {
  final List<String> options;
  final String? value;
  final ValueChanged<String>? onChanged;

  const MatchingAnswer({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return DropdownButtonFormField<String>(
      // ignore: deprecated_member_use
      value: options.contains(value) ? value : null,
      isExpanded: true,
      decoration: InputDecoration(
        hintText: 'Chọn đáp án',
        filled: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      ),
      items: [
        for (final o in options)
          DropdownMenuItem(
              value: o, child: Text(o, overflow: TextOverflow.ellipsis)),
      ],
      onChanged: onChanged == null
          ? null
          : (v) {
              if (v != null) onChanged!(v);
            },
    );
  }
}

class FillAnswer extends StatefulWidget {
  final String value;
  final ValueChanged<String>? onChanged;

  const FillAnswer({super.key, required this.value, required this.onChanged});

  @override
  State<FillAnswer> createState() => _FillAnswerState();
}

class _FillAnswerState extends State<FillAnswer> {
  late final _c = TextEditingController(text: widget.value);

  @override
  void didUpdateWidget(FillAnswer old) {
    super.didUpdateWidget(old);
    if (widget.value != _c.text) _c.text = widget.value;
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _c,
      enabled: widget.onChanged != null,
      onChanged: widget.onChanged,
      maxLength: 200,
      textInputAction: TextInputAction.done,
      decoration: InputDecoration(
        hintText: 'Nhập câu trả lời',
        counterText: '',
        filled: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}
