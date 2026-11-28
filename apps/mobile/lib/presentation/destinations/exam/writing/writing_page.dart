import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/exam_attempt_service.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

const minWords = 50;
const maxWords = 1000;

int countWords(String s) =>
    s.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).length;

/// Đề mẫu cục bộ cho `testId == 'sample'` (luyện tự do, tự sửa đề được).
const _samplePrompt =
    'Some people believe that children should start learning a foreign language at primary school. Others think it is better to start at secondary school. Discuss both views and give your own opinion.';

/// Một bài viết trong đề: đề bài + bài làm + khoá nháp riêng.
class _Task {
  final String? questionId;
  final TextEditingController prompt;
  final TextEditingController essay = TextEditingController();
  final String draftKey;
  String taskType;

  _Task({
    required this.questionId,
    required String prompt,
    required this.taskType,
    required this.draftKey,
  }) : prompt = TextEditingController(text: prompt);

  String get label => taskType == 'task1' ? 'Task 1' : 'Task 2';

  void dispose() {
    prompt.dispose();
    essay.dispose();
  }
}

@RoutePage()
class WritingPage extends StatefulWidget {
  final String testId;
  const WritingPage({
    super.key,
    @PathParam('testId') required this.testId,
  });

  @override
  State<WritingPage> createState() => _WritingPageState();
}

class _WritingPageState extends State<WritingPage> {
  final _prefs = GetIt.I<SharedPreferences>();
  final _attempts = ExamAttemptService();
  late String _lang =
      _prefs.getString(UserSettingsStore.keyExplainLang) ?? 'vi';
  Timer? _saveDebounce;
  Timer? _ticker;
  List<_Task> _tasks = [];
  int _current = 0;
  String? _attemptId;
  String _title = 'Writing';
  DateTime _deadline = DateTime.now().add(const Duration(minutes: 40));
  bool _loading = true;
  String? _loadError;
  bool _grading = false;
  String? _error;

  bool get _isSample => widget.testId == 'sample';

  @override
  void initState() {
    super.initState();
    _load();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _saveDebounce?.cancel();
    _ticker?.cancel();
    for (final t in _tasks) {
      // Lưu nốt lần gõ cuối trước khi rời màn.
      _prefs.setString(t.draftKey, t.essay.text);
      t.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final List<_Task> tasks;
      if (_isSample) {
        tasks = [
          _Task(
            questionId: null,
            prompt: _samplePrompt,
            taskType: 'task2',
            draftKey: 'draft:writing:sample',
          ),
        ];
        _deadline = DateTime.now().add(const Duration(minutes: 40));
      } else {
        final test = await _attempts.fetchTest(widget.testId);
        final attempt = await _attempts.start(widget.testId);
        final saved = {for (final i in attempt.items) i.questionId: i.value};
        tasks = [
          for (final q in test.questions.where((q) => q.type == 'essay'))
            _Task(
              questionId: q.id,
              prompt: q.prompt,
              taskType: q.taskType ?? 'task2',
              draftKey: 'draft:writing:${widget.testId}:${q.id}',
            )..essay.text = saved[q.id] ?? '',
        ];
        if (tasks.isEmpty) {
          throw const GradingFailure('Đề này không có bài viết.');
        }
        _attemptId = attempt.id;
        _title = test.title;
        _deadline = attempt.deadlineAt?.toLocal() ??
            DateTime.now().add(Duration(minutes: test.durationMin));
      }
      for (final t in tasks) {
        // Nháp local mới hơn bản đã lưu trên máy chủ (chỉ lưu lúc nộp).
        final draft = _prefs.getString(t.draftKey);
        if (draft != null && draft.isNotEmpty) t.essay.text = draft;
        t.essay.addListener(() => _onEssayChanged(t));
      }
      if (!mounted) return;
      setState(() {
        _tasks = tasks;
        _loading = false;
      });
    } on GradingFailure catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _loadError = e.message;
        });
      }
    }
  }

  void _onEssayChanged(_Task t) {
    setState(() {}); // cập nhật đếm từ
    _saveDebounce?.cancel();
    _saveDebounce = Timer(const Duration(seconds: 1),
        () => _prefs.setString(t.draftKey, t.essay.text));
  }

  void _setSampleTask(String type) => setState(() {
        _tasks.first.taskType = type;
        _deadline =
            DateTime.now().add(Duration(minutes: type == 'task1' ? 20 : 40));
      });

  bool _wordsOk(_Task t) {
    final w = countWords(t.essay.text);
    return w >= minWords && w <= maxWords;
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _grading = true;
      _error = null;
    });
    try {
      final String id;
      final attemptId = _attemptId;
      if (attemptId == null) {
        final t = _tasks.first;
        final grade = await GetIt.I<GradingRemoteService>().gradeWriting(
          taskType: t.taskType,
          prompt: t.prompt.text.trim(),
          essay: t.essay.text,
          explainLang: _lang,
        );
        id = GetIt.I<GradingResultStore>().put(grade);
      } else {
        for (final t in _tasks) {
          await _attempts.saveAnswer(attemptId, t.questionId!, t.essay.text);
        }
        await _attempts.submit(attemptId, _lang);
        id = attemptId;
      }
      for (final t in _tasks) {
        await _prefs.remove(t.draftKey);
        t.essay.clear(); // để dispose không ghi lại nháp
      }
      if (!mounted) return;
      await context.router.replace(WritingResultRoute(attemptId: id));
    } on GradingFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading || _loadError != null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Writing')),
        body: Center(
          child: _loading
              ? const CircularProgressIndicator()
              : Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.error_outline, size: 48),
                    const SizedBox(height: 12),
                    Text(_loadError!, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: _load,
                      icon: const Icon(Icons.refresh),
                      label: const Text('Thử lại'),
                    ),
                  ]),
                ),
        ),
      );
    }

    final theme = Theme.of(context);
    final task = _tasks[_current];
    final words = countWords(task.essay.text);
    final wordsOk = _wordsOk(task);
    final allOk = _tasks.every(_wordsOk) &&
        _tasks.every((t) => t.prompt.text.trim().isNotEmpty);
    final remaining = _deadline.difference(DateTime.now()).inSeconds;
    final remainingSec = remaining < 0 ? 0 : remaining;
    final timeUp = remainingSec == 0;
    final mm = (remainingSec ~/ 60).toString().padLeft(2, '0');
    final ss = (remainingSec % 60).toString().padLeft(2, '0');

    return Scaffold(
      appBar: AppBar(
        title: Text(_title, overflow: TextOverflow.ellipsis),
        actions: [
          Center(
            child: Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Semantics(
                label: 'Thời gian còn lại $mm phút $ss giây',
                excludeSemantics: true,
                child: Text('$mm:$ss',
                    style: theme.textTheme.titleMedium?.copyWith(
                        color: timeUp ? theme.colorScheme.error : null)),
              ),
            ),
          ),
        ],
      ),
      body: Stack(children: [
        ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_isSample)
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'task1', label: Text('Task 1 (20\')')),
                  ButtonSegment(value: 'task2', label: Text('Task 2 (40\')')),
                ],
                selected: {task.taskType},
                onSelectionChanged:
                    _grading ? null : (s) => _setSampleTask(s.first),
              )
            else if (_tasks.length > 1)
              SegmentedButton<int>(
                segments: [
                  for (var i = 0; i < _tasks.length; i++)
                    ButtonSegment(
                      value: i,
                      label: Text(_tasks[i].label),
                      icon: Icon(_wordsOk(_tasks[i])
                          ? Icons.check_circle
                          : Icons.edit_note),
                    ),
                ],
                selected: {_current},
                onSelectionChanged:
                    _grading ? null : (s) => setState(() => _current = s.first),
              ),
            const SizedBox(height: 12),
            if (_isSample)
              TextField(
                controller: task.prompt,
                enabled: !_grading,
                maxLines: null,
                maxLength: 2000,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                    labelText: 'Đề bài', border: OutlineInputBorder()),
              )
            else
              Card(
                color: theme.colorScheme.surfaceContainerHigh,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Đề bài · ${task.label}',
                          style: theme.textTheme.labelLarge
                              ?.copyWith(color: theme.colorScheme.primary)),
                      const SizedBox(height: 8),
                      SelectableText(task.prompt.text,
                          style: theme.textTheme.bodyLarge),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 12),
            TextField(
              key: ValueKey('essay-$_current'),
              controller: task.essay,
              enabled: !_grading,
              minLines: 12,
              maxLines: null,
              keyboardType: TextInputType.multiline,
              decoration: const InputDecoration(
                  labelText: 'Bài viết',
                  alignLabelWithHint: true,
                  border: OutlineInputBorder()),
            ),
            const SizedBox(height: 4),
            Text(
              '$words từ (cần $minWords–$maxWords)'
              '${timeUp ? ' · Hết giờ, bạn vẫn có thể nộp' : ''}',
              style: TextStyle(color: wordsOk ? null : theme.colorScheme.error),
            ),
            if (_tasks.length > 1 && !allOk) ...[
              const SizedBox(height: 4),
              Text('Hoàn thành tất cả bài viết trước khi nộp.',
                  style: theme.textTheme.bodySmall),
            ],
            const SizedBox(height: 12),
            ExplainLangToggle(
                value: _lang,
                onChanged: _grading ? null : (v) => setState(() => _lang = v)),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Semantics(
                liveRegion: true,
                child: Text(_error!,
                    style: TextStyle(color: theme.colorScheme.error)),
              ),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _grading || !allOk ? null : _submit,
              icon: const Icon(Icons.auto_awesome),
              label: const Text('Nộp bài & chấm bằng AI'),
            ),
          ],
        ),
        if (_grading) const GradingOverlay(),
      ]),
    );
  }
}
