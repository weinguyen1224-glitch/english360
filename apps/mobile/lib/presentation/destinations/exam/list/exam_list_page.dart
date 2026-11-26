import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';

// ponytail: lối vào tạm cho D5 (Writing/Speaking) với testId mẫu.
// Đăng thay toàn bộ file này bằng danh sách đề thật (A1).
@RoutePage()
class ExamListPage extends StatelessWidget {
  const ExamListPage({super.key});

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Luyện thi')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Chọn kỹ năng', style: text.titleMedium),
          const SizedBox(height: 4),
          Text('AI chấm theo IELTS band descriptors', style: text.bodyMedium),
          const SizedBox(height: 16),
          _SkillCard(
            icon: Icons.edit_note_rounded,
            title: 'Writing',
            subtitle: 'Task 1 & 2 · chấm TR, CC, LR, GRA · chỉ ra lỗi',
            onTap: () => context.router.push(WritingRoute(testId: 'sample')),
          ),
          const SizedBox(height: 12),
          _SkillCard(
            icon: Icons.mic_rounded,
            title: 'Speaking',
            subtitle: 'Ghi âm 2 phút · chấm FC, LR, GRA, P · điểm từng từ',
            onTap: () => context.router.push(SpeakingRoute(testId: 'sample')),
          ),
          const SizedBox(height: 12),
          const _SkillCard(
            icon: Icons.menu_book_rounded,
            title: 'Reading',
            subtitle: 'Sắp có',
          ),
          const SizedBox(height: 12),
          const _SkillCard(
            icon: Icons.headphones_rounded,
            title: 'Listening',
            subtitle: 'Sắp có',
          ),
        ],
      ),
    );
  }
}

class _SkillCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  const _SkillCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final enabled = onTap != null;
    return Opacity(
      opacity: enabled ? 1 : .5,
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(icon, color: cs.onPrimaryContainer, size: 28),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: text.titleMedium
                            ?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(subtitle, style: text.bodySmall),
                  ],
                ),
              ),
              if (enabled) const Icon(Icons.chevron_right_rounded),
            ]),
          ),
        ),
      ),
    );
  }
}
