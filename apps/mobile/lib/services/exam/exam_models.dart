// Model tay cho API đề/bài làm (xem apps/backend/src/modules/assessment/dto).
// ponytail: class tay thay freezed để khỏi chạy build_runner.

const examSkills = ['reading', 'listening', 'writing', 'speaking'];
const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

List<T> _list<T>(Object? raw, T Function(Map<String, dynamic>) f) =>
    raw is List ? raw.whereType<Map<String, dynamic>>().map(f).toList() : [];

DateTime? _date(Object? v) => v is String ? DateTime.tryParse(v) : null;

double? _double(Object? v) => v is num ? v.toDouble() : null;

int? _int(Object? v) => v is num ? v.toInt() : null;

class TestSummary {
  final String id;
  final String title;
  final String skill;
  final String level;
  final int durationMin;
  final int questionCount;

  const TestSummary({
    required this.id,
    required this.title,
    required this.skill,
    required this.level,
    required this.durationMin,
    required this.questionCount,
  });

  factory TestSummary.fromJson(Map<String, dynamic> j) => TestSummary(
        id: j['id'] as String,
        title: j['title'] as String? ?? '',
        skill: j['skill'] as String? ?? '',
        level: j['level'] as String? ?? '',
        durationMin: _int(j['durationMin']) ?? 0,
        questionCount: _int(j['questionCount']) ?? 0,
      );
}

class Paged<T> {
  final List<T> items;
  final int page;
  final int totalPages;

  const Paged(
      {required this.items, required this.page, required this.totalPages});

  bool get hasMore => page < totalPages;

  factory Paged.fromJson(
          Map<String, dynamic> j, T Function(Map<String, dynamic>) f) =>
      Paged(
        items: _list(j['items'], f),
        page: _int(j['page']) ?? 1,
        totalPages: _int(j['totalPages']) ?? 1,
      );
}

class Question {
  final String id;
  final String type; // mcq | fill | tfng | matching | essay | speaking
  final String prompt;
  final List<String> options;

  /// Số thứ tự toàn đề, bắt đầu từ 1 (tính ở client).
  final int number;

  const Question({
    required this.id,
    required this.type,
    required this.prompt,
    required this.options,
    required this.number,
  });

  factory Question.fromJson(Map<String, dynamic> j, int number) => Question(
        id: j['id'] as String,
        type: j['type'] as String? ?? 'fill',
        prompt: j['prompt'] as String? ?? '',
        options:
            (j['options'] as List?)?.map((e) => e.toString()).toList() ?? [],
        number: number,
      );
}

class TestSection {
  final String id;
  final String? title;
  final String? passage;
  final String? audioUrl;
  final List<Question> questions;

  const TestSection({
    required this.id,
    required this.title,
    required this.passage,
    required this.audioUrl,
    required this.questions,
  });
}

class TestDetail {
  final String id;
  final String title;
  final String skill;
  final String level;
  final int durationMin;
  final List<TestSection> sections;

  const TestDetail({
    required this.id,
    required this.title,
    required this.skill,
    required this.level,
    required this.durationMin,
    required this.sections,
  });

  List<Question> get questions => [for (final s in sections) ...s.questions];

  factory TestDetail.fromJson(Map<String, dynamic> j) {
    var n = 0;
    final sections = [
      for (final s in (j['sections'] as List? ?? const [])
          .whereType<Map<String, dynamic>>())
        TestSection(
          id: s['id'] as String? ?? '',
          title: s['title'] as String?,
          passage: s['passage'] as String?,
          audioUrl: s['audioUrl'] as String?,
          questions: [
            for (final q in (s['questions'] as List? ?? const [])
                .whereType<Map<String, dynamic>>())
              Question.fromJson(q, ++n),
          ],
        ),
    ];
    return TestDetail(
      id: j['id'] as String,
      title: j['title'] as String? ?? '',
      skill: j['skill'] as String? ?? '',
      level: j['level'] as String? ?? '',
      durationMin: _int(j['durationMin']) ?? 0,
      sections: sections,
    );
  }
}

class AttemptItem {
  final String questionId;
  final String? value;
  final bool? correct;
  final List<String>? answer;
  final int? hintLevel;
  final Map<String, dynamic>? grading;

  bool get hintUsed => hintLevel != null;

  const AttemptItem({
    required this.questionId,
    required this.value,
    required this.correct,
    required this.answer,
    required this.hintLevel,
    required this.grading,
  });

  factory AttemptItem.fromJson(Map<String, dynamic> j) => AttemptItem(
        questionId: j['questionId'] as String,
        value: j['value'] as String?,
        correct: j['correct'] as bool?,
        answer: (j['answer'] as List?)?.map((e) => e.toString()).toList(),
        hintLevel: _int(j['hintLevel']),
        grading: j['grading'] as Map<String, dynamic>?,
      );
}

class Attempt {
  final String id;
  final String testId;
  final String title;
  final String skill;
  final String status; // in_progress | grading | submitted
  final DateTime? deadlineAt;
  final int? raw;
  final int? total;
  final double? band;
  final String? cefr;
  final List<AttemptItem> items;

  const Attempt({
    required this.id,
    required this.testId,
    required this.title,
    required this.skill,
    required this.status,
    required this.deadlineAt,
    required this.raw,
    required this.total,
    required this.band,
    required this.cefr,
    required this.items,
  });

  bool get inProgress => status == 'in_progress';

  factory Attempt.fromJson(Map<String, dynamic> j) => Attempt(
        id: j['id'] as String,
        testId: j['testId'] as String? ?? '',
        title: j['title'] as String? ?? '',
        skill: j['skill'] as String? ?? '',
        status: j['status'] as String? ?? 'in_progress',
        deadlineAt: _date(j['deadlineAt'])?.toLocal(),
        raw: _int(j['raw']),
        total: _int(j['total']),
        band: _double(j['band']),
        cefr: j['cefr'] as String?,
        items: _list(j['items'], AttemptItem.fromJson),
      );
}

class Explanation {
  final String explanation;
  final bool aiGenerated;
  final String? warning;

  const Explanation(
      {required this.explanation, required this.aiGenerated, this.warning});

  factory Explanation.fromJson(Map<String, dynamic> j) => Explanation(
        explanation: j['explanation'] as String? ?? '',
        aiGenerated: j['aiGenerated'] == true,
        warning: j['warning'] as String?,
      );
}
