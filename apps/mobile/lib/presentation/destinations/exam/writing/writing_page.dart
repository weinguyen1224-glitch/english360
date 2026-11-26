import 'dart:async';

import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/destinations/exam/common/grading_widgets.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

const minWords = 50;
const maxWords = 1000;

int countWords(String s) =>
    s.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).length;

/// ponytail: đề mẫu cục bộ; khi API đề của Hiệp (H1) xong thì load đề theo `testId`.
const _samplePrompt =
    'Some people believe that children should start learning a foreign language at primary school. Others think it is better to start at secondary school. Discuss both views and give your own opinion.';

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
  final _service = GetIt.I<GradingRemoteService>();
  final _prompt = TextEditingController(text: _samplePrompt);
  final _essay = TextEditingController();
  Timer? _saveDebounce;
  Timer? _ticker;
  String _taskType = 'task2';
  String _lang = 'vi';
  int _remainingSec = 40 * 60;
  bool _grading = false;
  String? _error;

  String get _draftKey => 'draft:writing:${widget.testId}';

  @override
  void initState() {
    super.initState();
    _essay.text = _prefs.getString(_draftKey) ?? '';
    _essay.addListener(_onEssayChanged);
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_remainingSec > 0) setState(() => _remainingSec--);
    });
  }

  @override
  void dispose() {
    _saveDebounce?.cancel();
    // Lưu nốt lần gõ cuối trước khi rời màn.
    _prefs.setString(_draftKey, _essay.text);
    _ticker?.cancel();
    _prompt.dispose();
    _essay.dispose();
    super.dispose();
  }

  void _onEssayChanged() {
    setState(() {}); // cập nhật đếm từ
    _saveDebounce?.cancel();
    _saveDebounce = Timer(const Duration(seconds: 1),
        () => _prefs.setString(_draftKey, _essay.text));
  }

  void _setTask(String t) => setState(() {
        _taskType = t;
        _remainingSec = (t == 'task1' ? 20 : 40) * 60;
      });

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _grading = true;
      _error = null;
    });
    try {
      final grade = await _service.gradeWriting(
        taskType: _taskType,
        prompt: _prompt.text.trim(),
        essay: _essay.text,
        explainLang: _lang,
      );
      await _prefs.remove(_draftKey);
      if (!mounted) return;
      final id = GetIt.I<GradingResultStore>().put(grade);
      await context.router.replace(WritingResultRoute(attemptId: id));
    } on GradingFailure catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _grading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final words = countWords(_essay.text);
    final wordsOk = words >= minWords && words <= maxWords;
    final timeUp = _remainingSec == 0;
    final mm = (_remainingSec ~/ 60).toString().padLeft(2, '0');
    final ss = (_remainingSec % 60).toString().padLeft(2, '0');

    return Scaffold(
      appBar: AppBar(
        title: const Text('Writing'),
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
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'task1', label: Text('Task 1 (20\')')),
                ButtonSegment(value: 'task2', label: Text('Task 2 (40\')')),
              ],
              selected: {_taskType},
              onSelectionChanged: _grading ? null : (s) => _setTask(s.first),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _prompt,
              enabled: !_grading,
              maxLines: null,
              maxLength: 2000,
              decoration: const InputDecoration(
                  labelText: 'Đề bài', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextField(
              key: const Key('essay'),
              controller: _essay,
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
              onPressed: _grading || !wordsOk || _prompt.text.trim().isEmpty
                  ? null
                  : _submit,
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
