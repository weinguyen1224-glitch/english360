/// Response của `POST /ai/grade/writing|speaking` (xem apps/backend/swagger.json).
/// ponytail: class tay thay freezed để khỏi chạy build_runner; nhiều model hơn thì chuyển freezed.
class Criterion {
  final String name;
  final double band;
  final String comment;

  const Criterion(
      {required this.name, required this.band, required this.comment});

  factory Criterion.fromJson(Map<String, dynamic> j) => Criterion(
        name: j['name'] as String,
        band: (j['band'] as num).toDouble(),
        comment: j['comment'] as String? ?? '',
      );
}

class WritingError {
  final String quote;
  final int start;
  final int end;
  final String type;
  final String fix;
  final String explanation;

  const WritingError({
    required this.quote,
    required this.start,
    required this.end,
    required this.type,
    required this.fix,
    required this.explanation,
  });

  factory WritingError.fromJson(Map<String, dynamic> j) => WritingError(
        quote: j['quote'] as String,
        start: j['start'] as int,
        end: j['end'] as int,
        type: j['type'] as String? ?? '',
        fix: j['fix'] as String? ?? '',
        explanation: j['explanation'] as String? ?? '',
      );
}

class WritingGrade {
  final String essay;
  final double overall;
  final List<Criterion> criteria;
  final List<WritingError> errors;
  final String improvedVersion;

  const WritingGrade({
    required this.essay,
    required this.overall,
    required this.criteria,
    required this.errors,
    required this.improvedVersion,
  });

  /// `essay` không có trong response; giữ lại để tô màu theo start/end.
  factory WritingGrade.fromJson(Map<String, dynamic> j,
          {required String essay}) =>
      WritingGrade(
        essay: essay,
        overall: (j['overall'] as num).toDouble(),
        criteria: _list(j['criteria'], Criterion.fromJson),
        errors: _list(j['errors'], WritingError.fromJson),
        improvedVersion: j['improvedVersion'] as String? ?? '',
      );
}

class PronWord {
  final String word;
  final double score;
  final String errorType;

  const PronWord(
      {required this.word, required this.score, required this.errorType});

  factory PronWord.fromJson(Map<String, dynamic> j) => PronWord(
        word: j['word'] as String,
        score: (j['score'] as num).toDouble(),
        errorType: j['errorType'] as String? ?? 'None',
      );
}

class Pronunciation {
  final double accuracy;
  final double fluency;
  final double completeness;
  final double? prosody;
  final List<PronWord> words;

  const Pronunciation({
    required this.accuracy,
    required this.fluency,
    required this.completeness,
    required this.prosody,
    required this.words,
  });

  factory Pronunciation.fromJson(Map<String, dynamic> j) => Pronunciation(
        accuracy: (j['accuracy'] as num).toDouble(),
        fluency: (j['fluency'] as num).toDouble(),
        completeness: (j['completeness'] as num).toDouble(),
        prosody: (j['prosody'] as num?)?.toDouble(),
        words: _list(j['words'], PronWord.fromJson),
      );
}

class SpeakingGrade {
  final String transcript;
  final double overall;
  final List<Criterion> criteria;
  final Pronunciation? pronunciation;
  final String feedback;
  final String? warning;

  const SpeakingGrade({
    required this.transcript,
    required this.overall,
    required this.criteria,
    required this.pronunciation,
    required this.feedback,
    this.warning,
  });

  factory SpeakingGrade.fromJson(Map<String, dynamic> j) => SpeakingGrade(
        transcript: j['transcript'] as String,
        overall: (j['overall'] as num).toDouble(),
        criteria: _list(j['criteria'], Criterion.fromJson),
        pronunciation: j['pronunciation'] == null
            ? null
            : Pronunciation.fromJson(
                j['pronunciation'] as Map<String, dynamic>),
        feedback: j['feedback'] as String? ?? '',
        warning: j['warning'] as String?,
      );
}

List<T> _list<T>(Object? raw, T Function(Map<String, dynamic>) f) =>
    (raw as List? ?? const [])
        .map((e) => f(e as Map<String, dynamic>))
        .toList();
