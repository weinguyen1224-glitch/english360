import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/services/chat/chat_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _examplePrompts = [
  'Tạo quiz 10 câu về thì hiện tại hoàn thành',
  'Phân biệt "since" và "for"',
  'Sửa lỗi câu: "She don\'t like coffee"',
  'Khi nào dùng mạo từ "the"?',
];

const _grammarPrompts = [
  'Giải thích cấu trúc này',
  'Cho ví dụ',
  'Lỗi hay gặp',
];

class _Msg {
  final String role; // user | assistant
  String content;
  bool streaming;
  String? error;

  /// User text to resend when [error] is set.
  final String? retryText;
  ChatQuiz? quiz;

  _Msg.user(this.content)
      : role = 'user',
        streaming = false,
        retryText = null;
  _Msg.assistant({this.content = '', this.streaming = false, this.retryText})
      : role = 'assistant';
}

/// `grammarSlug`: mở từ màn ngữ pháp (O4b) để hỏi AI về cấu trúc đó.
/// `q`: câu hỏi gửi ngay khi mở.
@RoutePage()
class ChatPage extends StatefulWidget {
  final String? grammarSlug;
  final String? q;
  const ChatPage({
    super.key,
    @QueryParam('grammarSlug') this.grammarSlug,
    @QueryParam('q') this.q,
  });

  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  final _service = ChatRemoteService.fromGetIt();
  final _input = TextEditingController();
  final _scroll = ScrollController();

  late String _lang =
      UserSettingsStore(GetIt.I<SharedPreferences>()).load().explainLang;
  String? _conversationId;
  String? _title;
  String? _grammarSlug;
  final List<_Msg> _messages = [];
  List<String> _suggestions = [];
  bool _loadingHistory = false;
  StreamSubscription<ChatStreamEvent>? _sub;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _newChat(grammarSlug: widget.grammarSlug);
    _sendInitial();
  }

  void _sendInitial() {
    final q = widget.q;
    if (q == null || q.trim().isEmpty) return;
    WidgetsBinding.instance.addPostFrameCallback((_) => _send(q));
  }

  @override
  void didUpdateWidget(ChatPage old) {
    super.didUpdateWidget(old);
    // Tab page is reused when navigated to again with a new slug.
    if ((widget.grammarSlug != null && widget.grammarSlug != old.grammarSlug) ||
        (widget.q != null && widget.q != old.q)) {
      _newChat(grammarSlug: widget.grammarSlug);
      _sendInitial();
    }
  }

  @override
  void dispose() {
    _sub?.cancel();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _newChat({String? grammarSlug}) {
    _sub?.cancel();
    setState(() {
      _sending = false;
      _conversationId = null;
      _title = null;
      _grammarSlug = grammarSlug;
      _messages.clear();
      _suggestions = grammarSlug != null ? _grammarPrompts : [];
    });
  }

  Future<void> _open(ChatConversation c) async {
    _sub?.cancel();
    setState(() {
      _sending = false;
      _conversationId = c.id;
      _title = c.title;
      _grammarSlug = null;
      _messages.clear();
      _suggestions = [];
      _loadingHistory = true;
    });
    try {
      final history = await _service.listMessages(c.id);
      if (!mounted || _conversationId != c.id) return;
      setState(() {
        _messages.addAll(history.map((m) => m.role == 'user'
            ? _Msg.user(m.content)
            : _Msg.assistant(content: m.content)));
      });
      _scrollToEnd();
    } on ChatFailure catch (e) {
      _snack(e.message);
    } finally {
      if (mounted) setState(() => _loadingHistory = false);
    }
  }

  void _snack(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _send(String raw, {bool addUserBubble = true}) async {
    final text = raw.trim();
    if (text.isEmpty || _sending) return;
    final bot = _Msg.assistant(streaming: true, retryText: text);
    setState(() {
      if (addUserBubble) _messages.add(_Msg.user(text));
      _messages.add(bot);
      _suggestions = [];
      _input.clear();
      _sending = true;
    });
    _scrollToEnd();

    // False once user switched/reset the chat meanwhile.
    bool alive() => mounted && _messages.contains(bot);

    void fail(String message) {
      if (!alive()) return;
      setState(() {
        bot
          ..streaming = false
          ..error = message;
        _sending = false;
      });
    }

    if (_conversationId == null) {
      try {
        final c = await _service.createConversation(
            title: text.length > 60 ? '${text.substring(0, 60)}…' : text);
        if (!alive()) return;
        setState(() {
          _conversationId = c.id;
          _title = c.title;
        });
      } on ChatFailure catch (e) {
        return fail(e.message);
      }
    }

    _sub = _service
        .sendMessage(
          conversationId: _conversationId!,
          content: text,
          explainLang: _lang,
          grammarSlug: _grammarSlug,
        )
        .listen(
          (e) {
            setState(() {
              if (e.delta != null) bot.content += e.delta!;
              if (e.done) {
                bot.streaming = false;
                bot.quiz = e.quiz;
                _suggestions = e.suggestions;
              }
            });
            _scrollToEnd();
          },
          onError: (Object e) => fail(
              e is ChatFailure ? e.message : 'Có lỗi xảy ra, thử lại sau.'),
          onDone: () {
            if (alive()) setState(() => _sending = false);
          },
          cancelOnError: true,
        );
  }

  void _retry(_Msg failed) {
    setState(() => _messages.remove(failed));
    _send(failed.retryText!, addUserBubble: false);
  }

  void _showConversations() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheet) => _ConversationSheet(
        service: _service,
        currentId: _conversationId,
        onNew: () {
          Navigator.pop(sheet);
          _newChat();
        },
        onOpen: (c) {
          Navigator.pop(sheet);
          _open(c);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Lịch sử trò chuyện',
          icon: const Icon(Icons.forum_outlined),
          onPressed: _showConversations,
        ),
        title: Text(_title ?? 'Gia sư AI', overflow: TextOverflow.ellipsis),
        actions: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: SegmentedButton<String>(
              showSelectedIcon: false,
              style: const ButtonStyle(
                visualDensity: VisualDensity.compact,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              segments: const [
                ButtonSegment(value: 'vi', label: Text('Vi')),
                ButtonSegment(value: 'en', label: Text('En')),
              ],
              selected: {_lang},
              onSelectionChanged: (s) => setState(() => _lang = s.first),
            ),
          ),
          IconButton(
            tooltip: 'Cuộc trò chuyện mới',
            icon: const Icon(Icons.add_comment_outlined),
            onPressed: _sending ? null : () => _newChat(),
          ),
        ],
      ),
      body: Column(children: [
        if (_grammarSlug != null)
          MaterialBanner(
            leading: Icon(Icons.menu_book_outlined, color: cs.primary),
            content: Text(
                'Đang hỏi về cấu trúc ngữ pháp "$_grammarSlug". Hãy chọn gợi ý hoặc đặt câu hỏi của bạn.'),
            actions: [
              TextButton(
                onPressed: () => setState(() => _grammarSlug = null),
                child: const Text('Bỏ ngữ cảnh'),
              ),
            ],
          ),
        Expanded(
          child: _loadingHistory
              ? const Center(child: CircularProgressIndicator())
              : _messages.isEmpty
                  ? _buildEmpty(context)
                  : ListView.builder(
                      controller: _scroll,
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                      itemCount: _messages.length,
                      itemBuilder: (_, i) => _Bubble(
                        msg: _messages[i],
                        onRetry: _retry,
                      ),
                    ),
        ),
        if (_suggestions.isNotEmpty && !_sending)
          SizedBox(
            height: 48,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: _suggestions.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) => ActionChip(
                avatar: const Icon(Icons.auto_awesome, size: 16),
                label: Text(_suggestions[i]),
                onPressed: () => _send(_suggestions[i]),
              ),
            ),
          ),
        _buildComposer(context),
      ]),
    );
  }

  Widget _buildEmpty(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Icon(Icons.smart_toy_outlined, size: 64, color: cs.primary),
        const SizedBox(height: 12),
        Text('Xin chào! Mình là gia sư AI.',
            textAlign: TextAlign.center,
            style: t.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Text('Hỏi mình về ngữ pháp, từ vựng hoặc nhờ tạo bài luyện tập.',
            textAlign: TextAlign.center,
            style: t.bodyMedium?.copyWith(color: cs.onSurfaceVariant)),
        const SizedBox(height: 24),
        for (final p
            in _grammarSlug != null ? _grammarPrompts : _examplePrompts)
          Card(
            margin: const EdgeInsets.only(bottom: 8),
            child: ListTile(
              leading: const Icon(Icons.lightbulb_outline),
              title: Text(p),
              trailing: const Icon(Icons.north_east, size: 18),
              onTap: () => _send(p),
            ),
          ),
      ],
    );
  }

  Widget _buildComposer(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
        child: Row(children: [
          Expanded(
            child: TextField(
              controller: _input,
              minLines: 1,
              maxLines: 5,
              textInputAction: TextInputAction.send,
              onSubmitted: _send,
              decoration: InputDecoration(
                hintText: 'Nhập câu hỏi…',
                border:
                    OutlineInputBorder(borderRadius: BorderRadius.circular(24)),
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            tooltip: 'Gửi',
            onPressed: _sending ? null : () => _send(_input.text),
            icon: _sending
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.send),
          ),
        ]),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  final _Msg msg;
  final void Function(_Msg) onRetry;

  const _Bubble({required this.msg, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mine = msg.role == 'user';
    final maxW = MediaQuery.sizeOf(context).width * .82;

    Widget body;
    if (mine) {
      body = Text(msg.content, style: TextStyle(color: cs.onPrimary));
    } else if (msg.content.isEmpty && msg.streaming) {
      body = const SizedBox(
          width: 24,
          height: 24,
          child: Padding(
            padding: EdgeInsets.all(4),
            child: CircularProgressIndicator(strokeWidth: 2),
          ));
    } else {
      body = MarkdownBody(data: msg.content, selectable: !msg.streaming);
    }

    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxW),
        child: Column(
          crossAxisAlignment:
              mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            if (msg.content.isNotEmpty || msg.streaming)
              Container(
                margin: const EdgeInsets.symmetric(vertical: 4),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: mine ? cs.primary : cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.only(
                    topLeft: const Radius.circular(16),
                    topRight: const Radius.circular(16),
                    bottomLeft: Radius.circular(mine ? 16 : 4),
                    bottomRight: Radius.circular(mine ? 4 : 16),
                  ),
                ),
                child: body,
              ),
            if (msg.error != null)
              Card(
                color: cs.errorContainer,
                margin: const EdgeInsets.symmetric(vertical: 4),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(Icons.error_outline, color: cs.onErrorContainer),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(msg.error!,
                          style: TextStyle(color: cs.onErrorContainer)),
                    ),
                    if (msg.retryText != null)
                      TextButton.icon(
                        onPressed: () => onRetry(msg),
                        icon: const Icon(Icons.refresh),
                        label: const Text('Gửi lại'),
                      ),
                  ]),
                ),
              ),
            if (msg.quiz != null) _QuizCard(quiz: msg.quiz!),
          ],
        ),
      ),
    );
  }
}

/// O6b: thẻ "Bắt đầu quiz" khi AI tạo quiz.
class _QuizCard extends StatelessWidget {
  final ChatQuiz quiz;
  const _QuizCard({required this.quiz});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = Theme.of(context).textTheme;
    return Card(
      color: cs.secondaryContainer,
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.quiz_outlined, size: 32, color: cs.onSecondaryContainer),
          const SizedBox(width: 12),
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(quiz.topic,
                    style: t.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                Text('${quiz.count} câu hỏi', style: t.bodySmall),
              ],
            ),
          ),
          const SizedBox(width: 12),
          FilledButton.icon(
            onPressed: () => context.router.push(PracticeSetupRoute(
                source: 'ai', topic: quiz.topic, count: quiz.count)),
            icon: const Icon(Icons.play_arrow),
            label: const Text('Bắt đầu quiz'),
          ),
        ]),
      ),
    );
  }
}

class _ConversationSheet extends StatefulWidget {
  final ChatRemoteService service;
  final String? currentId;
  final VoidCallback onNew;
  final void Function(ChatConversation) onOpen;

  const _ConversationSheet({
    required this.service,
    required this.currentId,
    required this.onNew,
    required this.onOpen,
  });

  @override
  State<_ConversationSheet> createState() => _ConversationSheetState();
}

class _ConversationSheetState extends State<_ConversationSheet> {
  late Future<List<ChatConversation>> _future =
      widget.service.listConversations();

  String _date(DateTime? d) {
    if (d == null) return '';
    final l = d.toLocal();
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(l.day)}/${two(l.month)}/${l.year} ${two(l.hour)}:${two(l.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: MediaQuery.sizeOf(context).height * .7,
      child: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: Row(children: [
            Text('Cuộc trò chuyện',
                style: Theme.of(context).textTheme.titleLarge),
            const Spacer(),
            FilledButton.tonalIcon(
              onPressed: widget.onNew,
              icon: const Icon(Icons.add),
              label: const Text('Mới'),
            ),
          ]),
        ),
        Expanded(
          child: FutureBuilder<List<ChatConversation>>(
            future: _future,
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snap.hasError) {
                final e = snap.error;
                return Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Text(e is ChatFailure ? e.message : 'Có lỗi xảy ra.',
                        textAlign: TextAlign.center),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      onPressed: () => setState(
                          () => _future = widget.service.listConversations()),
                      child: const Text('Thử lại'),
                    ),
                  ]),
                );
              }
              final items = snap.data!;
              if (items.isEmpty) {
                return const Center(
                    child: Text('Chưa có cuộc trò chuyện nào.'));
              }
              return ListView.builder(
                itemCount: items.length,
                itemBuilder: (_, i) {
                  final c = items[i];
                  return ListTile(
                    selected: c.id == widget.currentId,
                    leading: const Icon(Icons.chat_bubble_outline),
                    title: Text(c.title,
                        maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text(_date(c.updatedAt)),
                    onTap: () => widget.onOpen(c),
                  );
                },
              );
            },
          ),
        ),
      ]),
    );
  }
}
