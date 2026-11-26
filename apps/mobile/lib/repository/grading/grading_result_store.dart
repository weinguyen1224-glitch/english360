import 'package:flutter_template/services/grading/grading_models.dart';

/// Giữ kết quả chấm trong RAM để màn kết quả đọc theo `attemptId`.
/// ponytail: mất khi tắt app; khi Hiệp có API attempt (H2) thì màn kết quả gọi `GET /attempts/:id` thay vì store này.
class GradingResultStore {
  final _results = <String, Object>{};
  var _seq = 0;

  String put(Object grade) {
    final id = 'local-${DateTime.now().millisecondsSinceEpoch}-${_seq++}';
    _results[id] = grade;
    return id;
  }

  WritingGrade? writing(String id) => _get(id);
  SpeakingGrade? speaking(String id) => _get(id);

  T? _get<T>(String id) {
    final r = _results[id];
    return r is T ? r : null;
  }
}
