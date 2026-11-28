List<String>? _strList(Object? raw) =>
    raw is List ? raw.map((e) => e.toString()).toList() : null;

int _int(Object? raw, [int fallback = 0]) =>
    raw is num ? raw.toInt() : int.tryParse('$raw') ?? fallback;

class PracticeTopic {
  final String tag;
  final int count;

  const PracticeTopic({required this.tag, required this.count});

  factory PracticeTopic.fromJson(Map<String, dynamic> json) => PracticeTopic(
        tag: json['tag']?.toString() ?? '',
        count: _int(json['count']),
      );
}

class PracticeScore {
  final int correct;
  final int answered;
  final int total;

  const PracticeScore({
    required this.correct,
    required this.answered,
    required this.total,
  });

  factory PracticeScore.fromJson(Object? raw) {
    final json = raw is Map ? raw : const {};
    return PracticeScore(
      correct: _int(json['correct']),
      answered: _int(json['answered']),
      total: _int(json['total']),
    );
  }
}

class PracticeItem {
  final String questionId;
  final int position;

  /// mcq | fill | tfng
  final String type;
  final String prompt;
  final List<String>? options;
  final List<String> tags;
  final String? value;
  final bool? correct;
  final bool timedOut;
  final List<String>? answer;
  final String? explanation;

  const PracticeItem({
    required this.questionId,
    required this.position,
    required this.type,
    required this.prompt,
    required this.options,
    required this.tags,
    this.value,
    this.correct,
    this.timedOut = false,
    this.answer,
    this.explanation,
  });

  bool get answered => correct != null;

  /// tfng thường không kèm options: dùng bộ đáp án cố định.
  List<String> get choices {
    if (options != null && options!.isNotEmpty) return options!;
    if (type == 'tfng') return const ['TRUE', 'FALSE', 'NOT GIVEN'];
    return const [];
  }

  factory PracticeItem.fromJson(Map<String, dynamic> json) => PracticeItem(
        questionId: json['questionId']?.toString() ?? '',
        position: _int(json['position']),
        type: json['type']?.toString() ?? 'mcq',
        prompt: json['prompt']?.toString() ?? '',
        options: _strList(json['options']),
        tags: _strList(json['tags']) ?? const [],
        value: json['value']?.toString(),
        correct: json['correct'] is bool ? json['correct'] as bool : null,
        timedOut: json['timedOut'] == true,
        answer: _strList(json['answer']),
      );

  PracticeItem withResult(String value, PracticeAnswerResult r) => PracticeItem(
        questionId: questionId,
        position: position,
        type: type,
        prompt: prompt,
        options: options,
        tags: tags,
        value: value,
        correct: r.correct,
        timedOut: r.timedOut,
        answer: r.answer,
        explanation: r.explanation,
      );
}

class PracticeSession {
  final String id;
  final String source;
  final String? topic;
  final int? secondsPerQuestion;
  final List<String> focusTags;
  final DateTime? finishedAt;
  final PracticeScore score;
  final List<PracticeItem> items;

  const PracticeSession({
    required this.id,
    required this.source,
    required this.topic,
    required this.secondsPerQuestion,
    required this.focusTags,
    required this.finishedAt,
    required this.score,
    required this.items,
  });

  factory PracticeSession.fromJson(Map<String, dynamic> json) {
    final items = (json['items'] is List ? json['items'] as List : const [])
        .whereType<Map>()
        .map((e) => PracticeItem.fromJson(Map<String, dynamic>.from(e)))
        .toList()
      ..sort((a, b) => a.position.compareTo(b.position));
    final secs = json['secondsPerQuestion'];
    return PracticeSession(
      id: json['id']?.toString() ?? '',
      source: json['source']?.toString() ?? 'bank',
      topic: json['topic']?.toString(),
      secondsPerQuestion: secs == null ? null : _int(secs),
      focusTags: _strList(json['focusTags']) ?? const [],
      finishedAt: DateTime.tryParse(json['finishedAt']?.toString() ?? ''),
      score: PracticeScore.fromJson(json['score']),
      items: items,
    );
  }
}

class PracticeAnswerResult {
  final bool correct;
  final bool timedOut;
  final List<String> answer;
  final String? explanation;
  final bool finished;
  final PracticeScore score;

  const PracticeAnswerResult({
    required this.correct,
    required this.timedOut,
    required this.answer,
    required this.explanation,
    required this.finished,
    required this.score,
  });

  factory PracticeAnswerResult.fromJson(Map<String, dynamic> json) =>
      PracticeAnswerResult(
        correct: json['correct'] == true,
        timedOut: json['timedOut'] == true,
        answer: _strList(json['answer']) ?? const [],
        explanation: json['explanation']?.toString(),
        finished: json['finished'] == true,
        score: PracticeScore.fromJson(json['score']),
      );
}
