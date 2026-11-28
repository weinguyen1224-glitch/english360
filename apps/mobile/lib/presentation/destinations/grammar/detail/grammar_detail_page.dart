import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/grammar/grammar_entry.dart';

@RoutePage()
class GrammarDetailPage extends StatelessWidget {
  final String slug;
  const GrammarDetailPage({super.key, @PathParam('slug') required this.slug});

  @override
  Widget build(BuildContext context) {
    final matches = grammarEntries.where((entry) => entry.slug == slug);
    if (matches.isEmpty) {
      return Scaffold(
          appBar: AppBar(title: const Text('Ngữ pháp')),
          body: const Center(child: Text('Không tìm thấy cấu trúc ngữ pháp.')));
    }
    return GrammarContent(entry: matches.first);
  }
}

class GrammarContent extends StatelessWidget {
  final GrammarEntry entry;
  const GrammarContent({super.key, required this.entry});

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(entry.title)),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Chip(
            avatar: const Icon(Icons.folder_open, size: 18),
            label: Text(entry.category)),
        Text(entry.title,
            style: Theme.of(context)
                .textTheme
                .headlineMedium
                ?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 20),
        _section(context, 'Công thức', entry.formula, Icons.functions),
        _section(context, 'Cách dùng', entry.usage, Icons.lightbulb_outline),
        _listSection(context, 'Ví dụ', entry.examples, Icons.format_quote),
        _listSection(context, 'Lỗi thường gặp', entry.mistakes,
            Icons.warning_amber_outlined),
        const SizedBox(height: 12),
        FilledButton.icon(
            onPressed: () => context.router.push(ChatRoute(
                  grammarSlug: entry.slug,
                  suggestions: entry.examples
                      .take(3)
                      .map((example) => 'Giải thích: $example')
                      .toList(),
                )),
            icon: const Icon(Icons.chat_bubble_outline),
            label: const Text('Hỏi AI về cấu trúc này'))
      ]));

  Widget _section(
          BuildContext context, String title, String content, IconData icon) =>
      Card(
          child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _heading(context, title, icon),
                    const SizedBox(height: 12),
                    Text(content, style: Theme.of(context).textTheme.bodyLarge)
                  ])));
  Widget _listSection(BuildContext context, String title, List<String> values,
          IconData icon) =>
      Card(
          child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _heading(context, title, icon),
                    const SizedBox(height: 8),
                    ...values.map((value) => Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('•  '),
                              Expanded(child: Text(value))
                            ])))
                  ])));
  Widget _heading(BuildContext context, String title, IconData icon) =>
      Row(children: [
        Icon(icon, color: Theme.of(context).colorScheme.primary),
        const SizedBox(width: 8),
        Text(title,
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold))
      ]);
}
