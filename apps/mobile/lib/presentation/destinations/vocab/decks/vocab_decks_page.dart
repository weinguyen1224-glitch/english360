import 'dart:convert';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_template/navigation/base/app_router.dart';

@RoutePage()
class VocabDecksPage extends StatefulWidget {
  const VocabDecksPage({super.key});

  @override
  State<VocabDecksPage> createState() => _VocabDecksPageState();
}

class _VocabDecksPageState extends State<VocabDecksPage> {
  List<_Deck> _decks = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadDecks();
  }

  Future<void> _loadDecks() async {
    try {
      final json =
          await rootBundle.loadString('test/fixtures/vocab_decks.json');
      final data = jsonDecode(json) as List<dynamic>;
      if (mounted) {
        setState(() {
          _decks = data.map((value) {
            final item = value as Map<String, dynamic>;
            return _Deck(
              item['id'] as String,
              item['title'] as String,
              item['topic'] as String,
              item['dueToday'] as int,
              (item['cards'] as List<dynamic>).length,
            );
          }).toList();
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _createDeck() {
    final topic = TextEditingController();
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Tạo bộ thẻ theo chủ đề'),
        content: TextField(
          controller: topic,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Chủ đề'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () {
              if (topic.text.trim().isNotEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                      content: Text('Đã tạo bộ thẻ: ${topic.text.trim()}')),
                );
              }
              Navigator.pop(context);
            },
            child: const Text('Tạo'),
          ),
        ],
      ),
    ).then((_) => topic.dispose());
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final due = _decks.fold<int>(0, (sum, deck) => sum + deck.dueToday);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Từ vựng'),
        actions: [
          IconButton(
            tooltip: 'Tạo bộ thẻ',
            onPressed: _createDeck,
            icon: const Icon(Icons.add_rounded),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _decks.isEmpty
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('Không tải được bộ thẻ.'),
                      const SizedBox(height: 8),
                      FilledButton(
                          onPressed: _loadDecks, child: const Text('Thử lại')),
                    ],
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      color: Theme.of(context).colorScheme.primaryContainer,
                      child: Padding(
                        padding: const EdgeInsets.all(18),
                        child: Row(
                          children: [
                            const Icon(Icons.today_rounded, size: 34),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('$due thẻ cần ôn hôm nay',
                                      style: textTheme.titleMedium),
                                  const SizedBox(height: 4),
                                  const Text(
                                      'Ôn tập đều đặn để ghi nhớ lâu hơn.'),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Row(
                      children: [
                        Expanded(
                            child: Text('Bộ thẻ của bạn',
                                style: textTheme.titleLarge)),
                        TextButton.icon(
                          onPressed: _createDeck,
                          icon: const Icon(Icons.add),
                          label: const Text('Tạo bộ'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    for (final deck in _decks) ...[
                      Card(
                        clipBehavior: Clip.antiAlias,
                        child: ListTile(
                          leading: CircleAvatar(
                              child: Text(deck.topic.characters.first)),
                          title: Text(deck.title),
                          subtitle:
                              Text('${deck.topic} · ${deck.cardCount} thẻ'),
                          trailing: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text('${deck.dueToday}',
                                  style: textTheme.titleMedium),
                              const Text('ôn hôm nay'),
                            ],
                          ),
                          onTap: () => context.router
                              .push(VocabStudyRoute(deckId: deck.id)),
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                  ],
                ),
    );
  }
}

class _Deck {
  final String id;
  final String title;
  final String topic;
  final int dueToday;
  final int cardCount;

  const _Deck(this.id, this.title, this.topic, this.dueToday, this.cardCount);
}
