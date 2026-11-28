import 'dart:convert';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_tts/flutter_tts.dart';

@RoutePage()
class VocabStudyPage extends StatefulWidget {
  final String deckId;

  const VocabStudyPage({
    super.key,
    @PathParam('deckId') required this.deckId,
  });

  @override
  State<VocabStudyPage> createState() => _VocabStudyPageState();
}

class _VocabStudyPageState extends State<VocabStudyPage> {
  final FlutterTts _tts = FlutterTts();
  List<_Flashcard> _cards = [];
  bool _loading = true;
  int _index = 0;
  bool _flipped = false;
  bool _complete = false;

  @override
  void initState() {
    super.initState();
    _loadCards();
    _tts.setLanguage('en-US');
  }

  Future<void> _loadCards() async {
    try {
      final json =
          await rootBundle.loadString('test/fixtures/vocab_decks.json');
      final data = jsonDecode(json) as List<dynamic>;
      final deck = data.cast<Map<String, dynamic>>().firstWhere(
            (item) => item['id'] == widget.deckId,
            orElse: () => data.first as Map<String, dynamic>,
          );
      final cards = (deck['cards'] as List<dynamic>).map((value) {
        final item = value as Map<String, dynamic>;
        return _Flashcard(item['front'] as String, item['back'] as String,
            item['example'] as String);
      }).toList();
      if (mounted) {
        setState(() {
          _cards = cards;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  void dispose() {
    _tts.stop();
    super.dispose();
  }

  void _rate(String rating) {
    setState(() {
      if (_index + 1 == _cards.length) {
        _complete = true;
      } else {
        _index++;
        _flipped = false;
      }
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
          content: Text('Đã đánh giá: $rating'),
          duration: const Duration(milliseconds: 700)),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return Scaffold(
        appBar: AppBar(title: const Text('Học thẻ')),
        body: const Center(child: CircularProgressIndicator()),
      );
    }
    if (_cards.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: const Text('Học thẻ')),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Không tải được thẻ học.'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _loadCards, child: const Text('Thử lại')),
            ],
          ),
        ),
      );
    }
    if (_complete) {
      return Scaffold(
        appBar: AppBar(title: const Text('Hoàn thành ôn tập')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.celebration_rounded,
                    size: 72, color: Theme.of(context).colorScheme.primary),
                const SizedBox(height: 16),
                Text('Tuyệt vời!',
                    style: Theme.of(context).textTheme.headlineMedium),
                const SizedBox(height: 8),
                Text('Bạn đã ôn xong ${_cards.length} thẻ.'),
                const SizedBox(height: 20),
                FilledButton(
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Xong')),
              ],
            ),
          ),
        ),
      );
    }

    final card = _cards[_index];
    return Scaffold(
      appBar: AppBar(title: const Text('Học thẻ')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            LinearProgressIndicator(value: (_index + 1) / _cards.length),
            const SizedBox(height: 12),
            Text('Thẻ ${_index + 1} / ${_cards.length}'),
            const SizedBox(height: 22),
            Expanded(
              child: Center(
                child: GestureDetector(
                  onTap: () => setState(() => _flipped = !_flipped),
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 350),
                    transitionBuilder: (child, animation) =>
                        RotationYTransition(
                      turns:
                          Tween<double>(begin: 0.5, end: 1).animate(animation),
                      child: child,
                    ),
                    child: Card(
                      key: ValueKey(_flipped),
                      elevation: 4,
                      child: SizedBox(
                        width: double.infinity,
                        height: 300,
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(_flipped ? card.translation : card.word,
                                  textAlign: TextAlign.center,
                                  style: Theme.of(context)
                                      .textTheme
                                      .headlineMedium),
                              if (_flipped) ...[
                                const SizedBox(height: 18),
                                Text(card.example, textAlign: TextAlign.center),
                              ],
                              const SizedBox(height: 18),
                              Text(
                                  _flipped
                                      ? 'Chạm để xem từ'
                                      : 'Chạm để lật thẻ',
                                  style: Theme.of(context).textTheme.bodySmall),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton.filledTonal(
                  tooltip: 'Phát âm',
                  onPressed: () => _tts.speak(card.word),
                  icon: const Icon(Icons.volume_up_rounded),
                ),
                const SizedBox(width: 8),
                const Text('Nghe phát âm'),
              ],
            ),
            const SizedBox(height: 16),
            if (_flipped)
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 8,
                children: [
                  for (final rating in ['Again', 'Hard', 'Good', 'Easy'])
                    FilledButton.tonal(
                      onPressed: () => _rate(rating),
                      child: Text(rating),
                    ),
                ],
              )
            else
              const Text('Lật thẻ để xem nghĩa và đánh giá mức độ nhớ.'),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }
}

class RotationYTransition extends AnimatedWidget {
  const RotationYTransition(
      {required Animation<double> turns, required this.child, super.key})
      : super(listenable: turns);

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final turns = listenable as Animation<double>;
    return Transform(
      alignment: Alignment.center,
      transform: Matrix4.identity()..rotateY(turns.value * 3.141592653589793),
      child: child,
    );
  }
}

class _Flashcard {
  final String word;
  final String translation;
  final String example;

  const _Flashcard(this.word, this.translation, this.example);
}
