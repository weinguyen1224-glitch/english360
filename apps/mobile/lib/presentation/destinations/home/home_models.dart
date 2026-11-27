class DailyTodaySummary {
  final String date;
  final int wordsCount;
  final int questionsCount;
  final bool done;
  final int streak;

  const DailyTodaySummary({
    required this.date,
    required this.wordsCount,
    required this.questionsCount,
    required this.done,
    required this.streak,
  });

  factory DailyTodaySummary.fromJson(Map<String, dynamic> json) {
    final words = json['words'];
    final questions = json['questions'];
    return DailyTodaySummary(
      date: (json['date'] ?? '').toString(),
      wordsCount: (json['wordsCount'] as num?)?.toInt() ??
          (words is List ? words.length : 0),
      questionsCount: (json['questionsCount'] as num?)?.toInt() ??
          (questions is List ? questions.length : 0),
      done: json['done'] == true,
      streak: (json['streak'] as num?)?.toInt() ?? 0,
    );
  }
}

class SkillBands {
  final double overallBand;
  final String cefr;
  final double reading;
  final double listening;
  final double writing;
  final double speaking;

  const SkillBands({
    required this.overallBand,
    required this.cefr,
    required this.reading,
    required this.listening,
    required this.writing,
    required this.speaking,
  });

  factory SkillBands.fromJson(Map<String, dynamic> json) {
    final skills = json['skills'] is Map<String, dynamic>
        ? json['skills'] as Map<String, dynamic>
        : json;
    return SkillBands(
      overallBand: (json['overallBand'] as num?)?.toDouble() ?? 0.0,
      cefr: (json['cefr'] ?? 'B1').toString(),
      reading: (skills['reading'] as num?)?.toDouble() ?? 0.0,
      listening: (skills['listening'] as num?)?.toDouble() ?? 0.0,
      writing: (skills['writing'] as num?)?.toDouble() ?? 0.0,
      speaking: (skills['speaking'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class HomeDashboardData {
  final DailyTodaySummary daily;
  final SkillBands stats;
  final bool isSampleFallback;

  const HomeDashboardData({
    required this.daily,
    required this.stats,
    this.isSampleFallback = false,
  });

  factory HomeDashboardData.sample() {
    return const HomeDashboardData(
      daily: DailyTodaySummary(
        date: '2026-11-26',
        wordsCount: 10,
        questionsCount: 5,
        done: false,
        streak: 7,
      ),
      stats: SkillBands(
        overallBand: 6.5,
        cefr: 'B2',
        reading: 6.5,
        listening: 6.0,
        writing: 6.5,
        speaking: 6.0,
      ),
      isSampleFallback: true,
    );
  }
}
