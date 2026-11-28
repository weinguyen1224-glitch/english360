import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/services/practice/practice_models.dart';
import 'package:flutter_template/services/practice/practice_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// `source`/`topic` cho phép màn khác mở sẵn cấu hình: History "luyện ngay" (source=weak),
/// Chat "Bắt đầu quiz" (source=ai, topic, count).
@RoutePage()
class PracticeSetupPage extends StatefulWidget {
  final String? source;
  final String? topic;
  final int? count;
  const PracticeSetupPage({
    super.key,
    @QueryParam('source') this.source,
    @QueryParam('topic') this.topic,
    @QueryParam('count') this.count,
  });

  @override
  State<PracticeSetupPage> createState() => _PracticeSetupPageState();
}

const _sources = ['bank', 'weak', 'ai'];
const _secondOptions = <int?>[null, 15, 30, 60];
const _aiMax = 15;
const _topicPattern = r'^[\p{L}\p{N} -]+$';

class _PracticeSetupPageState extends State<PracticeSetupPage> {
  final _service = PracticeService();
  late final TextEditingController _aiTopic;

  late String _source;
  String? _bankTopic;
  late double _count;
  int? _seconds = 30;

  List<PracticeTopic>? _topics;
  String? _topicsError;
  bool _creating = false;
  int _progressStep = 0;
  Timer? _progressTimer;

  @override
  void initState() {
    super.initState();
    _source = _initialSource();
    final t = widget.topic?.trim();
    _aiTopic = TextEditingController(text: _source == 'ai' ? t : null);
    if (_source == 'bank' && t != null && t.isNotEmpty) _bankTopic = t;
    _count = (widget.count ?? 10).clamp(5, _maxCount).toDouble();
    _loadTopics();
    // Mở từ màn khác với cấu hình đầy đủ (VD Chat "Bắt đầu quiz"): vào thẳng.
    if (_sources.contains(widget.source) &&
        (widget.count != null || (t?.isNotEmpty ?? false))) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _canStart) _start();
      });
    }
  }

  /// History lưu `practice:source` vào prefs trước khi mở màn này không kèm query.
  String _initialSource() {
    if (_sources.contains(widget.source)) return widget.source!;
    if (GetIt.I.isRegistered<SharedPreferences>()) {
      final prefs = GetIt.I<SharedPreferences>();
      final saved = prefs.getString('practice:source');
      if (saved != null) {
        prefs.remove('practice:source');
        prefs.remove('practice:weak_tag');
        if (_sources.contains(saved)) return saved;
      }
    }
    return 'bank';
  }

  int get _maxCount => _source == 'ai' ? _aiMax : 30;

  @override
  void dispose() {
    _progressTimer?.cancel();
    _aiTopic.dispose();
    super.dispose();
  }

  Future<void> _loadTopics() async {
    setState(() => _topicsError = null);
    try {
      final topics = await _service.topics();
      if (!mounted) return;
      setState(() {
        _topics = topics;
        if (_bankTopic != null && !topics.any((t) => t.tag == _bankTopic)) {
          _bankTopic = null;
        }
      });
    } on PracticeFailure catch (e) {
      if (mounted) setState(() => _topicsError = e.message);
    }
  }

  void _setSource(String s) {
    setState(() {
      _source = s;
      if (_count > _maxCount) _count = _maxCount.toDouble();
    });
  }

  String? get _aiTopicError {
    final t = _aiTopic.text.trim();
    if (t.isEmpty) return null;
    if (t.length > 60) return 'Tối đa 60 ký tự';
    if (!RegExp(_topicPattern, unicode: true).hasMatch(t)) {
      return 'Chỉ gồm chữ, số, khoảng trắng và dấu gạch ngang';
    }
    return null;
  }

  bool get _canStart =>
      !_creating &&
      (_source != 'ai' ||
          (_aiTopic.text.trim().isNotEmpty && _aiTopicError == null));

  Future<void> _start() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _creating = true;
      _progressStep = 0;
    });
    _progressTimer = Timer.periodic(const Duration(seconds: 6), (_) {
      if (mounted) setState(() => _progressStep++);
    });
    try {
      final session = await _service.create(
        source: _source,
        topic: switch (_source) {
          'bank' => _bankTopic,
          'ai' => _aiTopic.text,
          _ => null,
        },
        count: _count.round(),
        secondsPerQuestion: _seconds,
      );
      if (!mounted) return;
      await context.router.replace(QuizRoute(sessionId: session.id));
    } on PracticeFailure catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      _progressTimer?.cancel();
      if (mounted) setState(() => _creating = false);
    }
  }

  String get _progressText {
    const ai = [
      'AI đang soạn câu hỏi cho bạn...',
      'Đang chọn các phương án gây nhiễu thật hợp lý...',
      'Đang kiểm tra lại đáp án...',
      'Sắp xong rồi, chờ thêm chút nhé!',
    ];
    if (_source != 'ai') return 'Đang chuẩn bị câu hỏi...';
    return ai[_progressStep.clamp(0, ai.length - 1)];
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return PopScope(
      canPop: !_creating,
      child: Stack(
        children: [
          Scaffold(
            appBar: AppBar(title: const Text('Luyện quiz')),
            body: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
              children: [
                _section(theme, 'Nguồn câu hỏi'),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(
                      value: 'bank',
                      label: Text('Ngân hàng'),
                      icon: Icon(Icons.inventory_2_outlined),
                    ),
                    ButtonSegment(
                      value: 'weak',
                      label: Text('Điểm yếu'),
                      icon: Icon(Icons.trending_down),
                    ),
                    ButtonSegment(
                      value: 'ai',
                      label: Text('AI tạo'),
                      icon: Icon(Icons.auto_awesome_outlined),
                    ),
                  ],
                  selected: {_source},
                  onSelectionChanged: (s) => _setSource(s.first),
                  showSelectedIcon: false,
                ),
                const SizedBox(height: 8),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 220),
                  switchInCurve: Curves.easeOutCubic,
                  switchOutCurve: Curves.easeInCubic,
                  transitionBuilder: (child, animation) => FadeTransition(
                    opacity: animation,
                    child: SlideTransition(
                      position: Tween<Offset>(
                        begin: const Offset(0, 0.08),
                        end: Offset.zero,
                      ).animate(animation),
                      child: child,
                    ),
                  ),
                  child: Text(
                    switch (_source) {
                      'bank' =>
                        'Câu ngẫu nhiên từ ngân hàng, ưu tiên câu bạn ít gặp.',
                      'weak' =>
                        'Tập trung vào các dạng câu bạn hay làm sai. Chưa đủ dữ liệu thì lấy ngẫu nhiên.',
                      _ =>
                        'AI soạn câu mới theo chủ đề bạn chọn (tối đa $_aiMax câu).',
                    },
                    key: ValueKey(_source),
                    style: theme.textTheme.bodySmall
                        ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ),
                AnimatedSize(
                  duration: const Duration(milliseconds: 200),
                  alignment: Alignment.topCenter,
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 220),
                    switchInCurve: Curves.easeOutCubic,
                    switchOutCurve: Curves.easeInCubic,
                    transitionBuilder: (child, animation) => FadeTransition(
                      opacity: animation,
                      child: SlideTransition(
                        position: Tween<Offset>(
                          begin: const Offset(0, 0.06),
                          end: Offset.zero,
                        ).animate(animation),
                        child: child,
                      ),
                    ),
                    child: KeyedSubtree(
                      key: ValueKey(_source),
                      child: _topicSection(theme),
                    ),
                  ),
                ),
                _section(theme, 'Số câu: ${_count.round()}'),
                Slider(
                  value: _count,
                  min: 5,
                  max: _maxCount.toDouble(),
                  divisions: _maxCount - 5,
                  label: '${_count.round()}',
                  onChanged: (v) => setState(() => _count = v),
                ),
                _section(theme, 'Thời gian mỗi câu'),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final s in _secondOptions)
                      ChoiceChip(
                        avatar: s == null
                            ? const Icon(Icons.all_inclusive, size: 18)
                            : null,
                        label: Text(s == null ? 'Không giới hạn' : '$s giây'),
                        selected: _seconds == s,
                        onSelected: (_) => setState(() => _seconds = s),
                      ),
                  ],
                ),
              ],
            ),
            bottomNavigationBar: SafeArea(
              minimum: const EdgeInsets.all(16),
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(52),
                ),
                onPressed: _canStart ? _start : null,
                icon: const Icon(Icons.play_arrow_rounded),
                label: const Text('Bắt đầu luyện'),
              ),
            ),
          ),
          if (_creating) _overlay(theme),
        ],
      ),
    );
  }

  Widget _section(ThemeData theme, String text) => Padding(
        padding: const EdgeInsets.only(top: 24, bottom: 8),
        child: Text(text, style: theme.textTheme.titleMedium),
      );

  Widget _topicSection(ThemeData theme) {
    if (_source == 'weak') return const SizedBox(width: double.infinity);
    if (_source == 'ai') {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _section(theme, 'Chủ đề'),
          TextField(
            controller: _aiTopic,
            maxLength: 60,
            textInputAction: TextInputAction.done,
            decoration: InputDecoration(
              border: const OutlineInputBorder(),
              hintText: 'VD: thì hiện tại hoàn thành, môi trường...',
              prefixIcon: const Icon(Icons.edit_note),
              errorText: _aiTopicError,
            ),
            onChanged: (_) => setState(() {}),
          ),
        ],
      );
    }
    final topics = _topics;
    Widget body;
    if (_topicsError != null) {
      body = Row(
        children: [
          Expanded(
            child: Text(_topicsError!,
                style: TextStyle(color: theme.colorScheme.error)),
          ),
          TextButton(onPressed: _loadTopics, child: const Text('Thử lại')),
        ],
      );
    } else if (topics == null) {
      body = const Padding(
        padding: EdgeInsets.all(8),
        child: LinearProgressIndicator(),
      );
    } else {
      body = Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          ChoiceChip(
            label: const Text('Tất cả'),
            selected: _bankTopic == null,
            onSelected: (_) => setState(() => _bankTopic = null),
          ),
          for (final t in topics)
            ChoiceChip(
              label: Text('${t.tag} (${t.count})'),
              selected: _bankTopic == t.tag,
              onSelected: (_) => setState(() => _bankTopic = t.tag),
            ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [_section(theme, 'Chủ đề'), body],
    );
  }

  Widget _overlay(ThemeData theme) {
    return Positioned.fill(
      child: ColoredBox(
        color: theme.colorScheme.scrim.withValues(alpha: 0.5),
        child: Center(
          child: Card(
            margin: const EdgeInsets.all(32),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const CircularProgressIndicator(),
                  const SizedBox(height: 20),
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 300),
                    child: Text(
                      _progressText,
                      key: ValueKey(_progressText),
                      textAlign: TextAlign.center,
                      style: theme.textTheme.titleSmall,
                    ),
                  ),
                  if (_source == 'ai') ...[
                    const SizedBox(height: 8),
                    Text(
                      'Có thể mất vài chục giây.',
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
