/// Đọc band từng kỹ năng từ `GET /stats/me`.
///
/// API trả `bandBySkill: {R, L, W, S}` (null nếu chưa làm bài kỹ năng đó).
/// Vẫn nhận dạng cũ `skills: {reading, listening, writing, speaking}`.
Map<String, double> parseSkillBands(Map<String, dynamic> json) {
  final bySkill = json['bandBySkill'];
  if (bySkill is Map) {
    double read(String key) => (bySkill[key] as num?)?.toDouble() ?? 0.0;
    return {
      'reading': read('R'),
      'listening': read('L'),
      'writing': read('W'),
      'speaking': read('S'),
    };
  }
  final skills = json['skills'] is Map ? json['skills'] as Map : json;
  double read(String key) => (skills[key] as num?)?.toDouble() ?? 0.0;
  return {
    'reading': read('reading'),
    'listening': read('listening'),
    'writing': read('writing'),
    'speaking': read('speaking'),
  };
}

const _skillNames = {
  'R': 'reading',
  'L': 'listening',
  'W': 'writing',
  'S': 'speaking',
};

/// Đổi khoá ngắn R/L/W/S của API sang tên đầy đủ; giữ nguyên nếu đã là tên đầy đủ.
String skillName(String key) => _skillNames[key] ?? key.toLowerCase();

/// Band overall IELTS: trung bình các kỹ năng đã có điểm, làm tròn tới 0.5
/// (x.25 lên x.5, x.75 lên x+1).
double computeOverallBand(Iterable<double> bands) {
  final done = bands.where((b) => b > 0).toList();
  if (done.isEmpty) return 0.0;
  final avg = done.reduce((a, b) => a + b) / done.length;
  return (avg * 2 + 0.5).floor() / 2;
}

/// Đối chiếu band IELTS sang CEFR, cùng bảng với máy chủ.
String cefrOf(double band) {
  if (band >= 8.5) return 'C2';
  if (band >= 7.0) return 'C1';
  if (band >= 5.5) return 'B2';
  if (band >= 4.0) return 'B1';
  if (band >= 3.0) return 'A2';
  return band > 0 ? 'A1' : '–';
}
