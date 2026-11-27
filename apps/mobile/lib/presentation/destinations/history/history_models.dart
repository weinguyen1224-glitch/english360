class BandHistoryPoint {
  final String date;
  final double band;
  final String skill;

  const BandHistoryPoint({
    required this.date,
    required this.band,
    required this.skill,
  });

  factory BandHistoryPoint.fromJson(Map<String, dynamic> json) {
    return BandHistoryPoint(
      date: (json['date'] ?? '').toString(),
      band: (json['band'] as num?)?.toDouble() ?? 0.0,
      skill: (json['skill'] ?? 'overall').toString(),
    );
  }
}

class WeakTagItem {
  final String tag;
  final String label;
  final double accuracy;

  const WeakTagItem({
    required this.tag,
    required this.label,
    required this.accuracy,
  });

  factory WeakTagItem.fromJson(Map<String, dynamic> json) {
    return WeakTagItem(
      tag: (json['tag'] ?? '').toString(),
      label: (json['label'] ?? json['tag'] ?? '').toString(),
      accuracy: (json['accuracy'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class AttemptItem {
  final String id;
  final String testId;
  final String title;
  final String skill;
  final double band;
  final String cefr;
  final int? correctCount;
  final int? totalCount;
  final DateTime? submittedAt;

  const AttemptItem({
    required this.id,
    required this.testId,
    required this.title,
    required this.skill,
    required this.band,
    required this.cefr,
    this.correctCount,
    this.totalCount,
    this.submittedAt,
  });

  factory AttemptItem.fromJson(Map<String, dynamic> json) {
    return AttemptItem(
      id: (json['id'] ?? '').toString(),
      testId: (json['testId'] ?? '').toString(),
      title: (json['title'] ?? 'Bài thi').toString(),
      skill: (json['skill'] ?? 'reading').toString().toLowerCase(),
      band: (json['band'] as num?)?.toDouble() ?? 0.0,
      cefr: (json['cefr'] ?? 'B1').toString(),
      correctCount: (json['correctCount'] as num?)?.toInt(),
      totalCount: (json['totalCount'] as num?)?.toInt(),
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString())
          : null,
    );
  }
}

class HistoryProgressData {
  final double reading;
  final double listening;
  final double writing;
  final double speaking;
  final List<BandHistoryPoint> bandHistory;
  final List<WeakTagItem> weakTags;
  final List<AttemptItem> attempts;
  final bool isSampleFallback;

  const HistoryProgressData({
    required this.reading,
    required this.listening,
    required this.writing,
    required this.speaking,
    required this.bandHistory,
    required this.weakTags,
    required this.attempts,
    this.isSampleFallback = false,
  });

  bool get isEmpty =>
      bandHistory.isEmpty && weakTags.isEmpty && attempts.isEmpty;

  factory HistoryProgressData.fromApi({
    required Map<String, dynamic> statsJson,
    required List<dynamic> attemptsList,
    bool isSampleFallback = false,
  }) {
    final skills = statsJson['skills'] is Map<String, dynamic>
        ? statsJson['skills'] as Map<String, dynamic>
        : statsJson;
    final historyRaw = statsJson['bandHistory'];
    final weakRaw = statsJson['weakTags'];

    return HistoryProgressData(
      reading: (skills['reading'] as num?)?.toDouble() ?? 0.0,
      listening: (skills['listening'] as num?)?.toDouble() ?? 0.0,
      writing: (skills['writing'] as num?)?.toDouble() ?? 0.0,
      speaking: (skills['speaking'] as num?)?.toDouble() ?? 0.0,
      bandHistory: historyRaw is List
          ? historyRaw
              .whereType<Map<String, dynamic>>()
              .map(BandHistoryPoint.fromJson)
              .toList()
          : const [],
      weakTags: weakRaw is List
          ? weakRaw
              .whereType<Map<String, dynamic>>()
              .map(WeakTagItem.fromJson)
              .toList()
          : const [],
      attempts: attemptsList
          .whereType<Map<String, dynamic>>()
          .map(AttemptItem.fromJson)
          .toList(),
      isSampleFallback: isSampleFallback,
    );
  }

  factory HistoryProgressData.sample() {
    return HistoryProgressData(
      reading: 6.5,
      listening: 6.0,
      writing: 6.5,
      speaking: 6.0,
      bandHistory: const [
        BandHistoryPoint(date: '2026-11-01', band: 5.5, skill: 'overall'),
        BandHistoryPoint(date: '2026-11-08', band: 6.0, skill: 'overall'),
        BandHistoryPoint(date: '2026-11-15', band: 6.0, skill: 'overall'),
        BandHistoryPoint(date: '2026-11-22', band: 6.5, skill: 'overall'),
      ],
      weakTags: const [
        WeakTagItem(
            tag: 'tfng', label: 'True / False / Not Given', accuracy: 0.45),
        WeakTagItem(
            tag: 'tenses', label: 'Thì động từ (Tenses)', accuracy: 0.55),
        WeakTagItem(
            tag: 'connectors', label: 'Từ nối học thuật', accuracy: 0.60),
      ],
      attempts: [
        AttemptItem(
          id: 'att-01',
          testId: 'reading-01',
          title: 'Urban Farming and Vertical Agriculture',
          skill: 'reading',
          band: 6.5,
          cefr: 'B2',
          correctCount: 6,
          totalCount: 7,
          submittedAt: DateTime.utc(2026, 11, 25, 14, 20),
        ),
        AttemptItem(
          id: 'att-02',
          testId: 'writing-01',
          title: 'Public Transport & Remote Work (Task 2)',
          skill: 'writing',
          band: 6.5,
          cefr: 'B2',
          submittedAt: DateTime.utc(2026, 11, 23, 9, 15),
        ),
        AttemptItem(
          id: 'att-03',
          testId: 'listening-01',
          title: 'University Library Orientation',
          skill: 'listening',
          band: 6.0,
          cefr: 'B2',
          correctCount: 3,
          totalCount: 4,
          submittedAt: DateTime.utc(2026, 11, 20, 18, 45),
        ),
        AttemptItem(
          id: 'att-04',
          testId: 'speaking-01',
          title: 'Hometown, Memorable Place & Urbanization',
          skill: 'speaking',
          band: 6.0,
          cefr: 'B2',
          submittedAt: DateTime.utc(2026, 11, 18, 11, 0),
        ),
      ],
      isSampleFallback: true,
    );
  }
}
