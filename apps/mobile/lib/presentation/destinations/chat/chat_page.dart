import 'dart:async';
import 'dart:convert';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_markdown/flutter_markdown.dart';

@RoutePage()
class ChatPage extends StatefulWidget {
  const ChatPage({super.key, this.grammarSlug, this.suggestions});

  final String? grammarSlug;
  final List<String>? suggestions;

  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final List<_Message> _messages = [];
  List<_Message> _history = [];
  bool _english = false;
  bool _sending = false;
  bool _failed = false;
  String? _retryText;

  @override
  void initState() {
    super.initState();
    _loadHistory();
    if (widget.grammarSlug != null) {
      _messages.add(_Message(
        false,
        'Mình muốn hỏi về cấu trúc **${widget.grammarSlug}**.',
      ));
    }
  }

  Future<void> _loadHistory() async {
    try {
      final json =
          await rootBundle.loadString('test/fixtures/chat_history.json');
      final history = (jsonDecode(json) as List<dynamic>)
          .map((item) => _Message(
                (item as Map<String, dynamic>)['role'] == 'assistant',
                item['content'] as String,
              ))
          .toList();
      if (mounted) {
        setState(() {
          _history = history;
          _messages.insertAll(0, history);
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _messages.insert(
            0, const _Message(true, 'Chào bạn! Mình là gia sư tiếng Anh.')));
      }
    }
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send([String? value]) async {
    final text = (value ?? _input.text).trim();
    if (text.isEmpty || _sending) return;
    _input.clear();
    setState(() {
      _messages.add(_Message(false, text));
      _sending = true;
      _failed = false;
      _retryText = null;
    });
    _scrollToBottom();
    await Future<void>.delayed(const Duration(milliseconds: 350));
    if (!mounted) return;
    if (text.toLowerCase().contains('[offline]')) {
      setState(() {
        _sending = false;
        _failed = true;
        _retryText = text;
      });
      return;
    }
    final response = _replyFor(text);
    final messageIndex = _messages.length;
    setState(() => _messages.add(const _Message(true, '')));
    for (var i = 1; i <= response.length; i++) {
      if (!mounted) return;
      await Future<void>.delayed(const Duration(milliseconds: 18));
      setState(() =>
          _messages[messageIndex] = _Message(true, response.substring(0, i)));
      _scrollToBottom();
    }
    if (mounted) setState(() => _sending = false);
  }

  String _replyFor(String text) {
    final answer = _english
        ? 'Let us break it down. **${text.replaceAll('?', '')}** is used in context. For example: *I have studied English for two years.*'
        : 'Mình cùng phân tích nhé. **${text.replaceAll('?', '')}** cần được hiểu theo ngữ cảnh. Ví dụ: *I have studied English for two years.*';
    return answer;
  }

  List<String> get _visibleSuggestions =>
      widget.suggestions ??
      const [
        'Giải thích cấu trúc này',
        'Cho ví dụ dễ hiểu',
        'Tạo bài tập cho tôi',
      ];

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 220), curve: Curves.easeOut);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Gia sư AI'),
        actions: [
          TextButton.icon(
            onPressed: () => setState(() => _english = !_english),
            icon: const Icon(Icons.translate_rounded),
            label: Text(_english ? 'English' : 'Tiếng Việt'),
          ),
          PopupMenuButton<String>(
            tooltip: 'Lịch sử hội thoại',
            icon: const Icon(Icons.history_rounded),
            onSelected: (_) {
              setState(() {
                _messages
                  ..clear()
                  ..addAll(_history);
              });
            },
            itemBuilder: (context) => const [
              PopupMenuItem(
                  value: 'recent', child: Text('Bài học present perfect')),
            ],
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView.builder(
              controller: _scroll,
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length + (_sending ? 1 : 0),
              itemBuilder: (context, index) {
                if (_sending && index == _messages.length) {
                  return const Align(
                    alignment: Alignment.centerLeft,
                    child: Padding(
                      padding: EdgeInsets.all(12),
                      child: SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2)),
                    ),
                  );
                }
                return _MessageBubble(message: _messages[index]);
              },
            ),
          ),
          if (_failed)
            MaterialBanner(
              content: const Text('Mất kết nối. Tin nhắn chưa được gửi.'),
              leading: const Icon(Icons.wifi_off_rounded),
              actions: [
                TextButton(
                    onPressed: () => _send(_retryText),
                    child: const Text('Gửi lại'))
              ],
            ),
          SizedBox(
            height: 48,
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              scrollDirection: Axis.horizontal,
              children: [
                for (final suggestion in _visibleSuggestions)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ActionChip(
                        label: Text(suggestion),
                        onPressed: () => _send(suggestion)),
                  ),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _input,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: const InputDecoration(
                        hintText: 'Nhập câu hỏi...',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _sending ? null : () => _send(),
                    icon: const Icon(Icons.send_rounded),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Message {
  final bool assistant;
  final String content;

  const _Message(this.assistant, this.content);
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({required this.message});

  final _Message message;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Align(
      alignment:
          message.assistant ? Alignment.centerLeft : Alignment.centerRight,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 340),
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: message.assistant
              ? colors.surfaceContainerHighest
              : colors.primaryContainer,
          borderRadius: BorderRadius.circular(16),
        ),
        child: MarkdownBody(data: message.content),
      ),
    );
  }
}
