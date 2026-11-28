import 'package:flutter_template/presentation/destinations/history/history_models.dart';
import 'package:flutter_template/presentation/destinations/home/home_models.dart';
import 'package:flutter_template/presentation/destinations/home/stats_parsing.dart';
import 'package:flutter_test/flutter_test.dart';

/// Đúng định dạng `GET /stats/me` của backend (StatsResponseDto).
const _apiStats = <String, dynamic>{
  'bandBySkill': {'R': 4.0, 'L': 7.0, 'W': 7.0, 'S': null},
  'history': [
    {'date': '2026-11-28T05:30:00.000Z', 'skill': 'R', 'band': 4.0},
    {'date': '2026-11-28T05:31:00.000Z', 'skill': 'L', 'band': 7.0},
  ],
  'weakTags': [
    {'tag': 'tfng', 'accuracy': 0.4, 'count': 5},
  ],
};

void main() {
  test('SkillBands đọc bandBySkill R/L/W/S và tự tính overall, CEFR', () {
    final s = SkillBands.fromJson(_apiStats);
    expect(s.reading, 4.0);
    expect(s.listening, 7.0);
    expect(s.writing, 7.0);
    expect(s.speaking, 0.0);
    expect(s.overallBand, 6.0); // (4 + 7 + 7) / 3 = 6.0
    expect(s.cefr, 'B2');
  });

  test('HistoryProgressData đọc history và đổi skill R/L sang tên đầy đủ', () {
    final d = HistoryProgressData.fromApi(statsJson: _apiStats, attemptsList: const []);
    expect(d.reading, 4.0);
    expect(d.bandHistory.map((p) => p.skill), ['reading', 'listening']);
    expect(d.weakTags.single.accuracy, 0.4);
  });

  test('overall IELTS làm tròn tới 0.5', () {
    expect(computeOverallBand([6.5, 6.5, 5.0, 7.0]), 6.5); // 6.25 -> 6.5
    expect(computeOverallBand([6.5, 6.5, 5.0, 6.5]), 6.0); // 6.125 -> 6.0
    expect(computeOverallBand([7.0, 7.0, 7.0, 8.0]), 7.5); // 7.25 -> 7.5
    expect(computeOverallBand([0, 0, 0, 0]), 0.0);
  });
}
