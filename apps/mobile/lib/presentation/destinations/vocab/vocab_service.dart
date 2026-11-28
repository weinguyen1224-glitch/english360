import 'package:dio/dio.dart';
import 'package:get_it/get_it.dart';

/// Lỗi API đã dịch sang tiếng Việt, dùng chung cho vocab/grammar/daily.
class ApiFailure implements Exception {
  final String message;
  const ApiFailure(this.message);

  @override
  String toString() => message;
}

/// Bóc lớp `{data: ...}` nếu có.
Object? unwrapData(Object? raw) =>
    raw is Map && raw.containsKey('data') ? raw['data'] : raw;

String mapDioError(DioException error) {
  final status = error.response?.statusCode;
  if (status == 429) return 'Bạn thao tác quá nhanh, đợi một chút rồi thử lại.';
  // Backend: `{ message: { message: string | string[] } }`.
  final body = error.response?.data;
  Object? msg = body is Map ? body['message'] : null;
  if (msg is Map) msg = msg['message'];
  if (msg is List) msg = msg.join('\n');
  if (msg is String && msg.isNotEmpty && status != 401) return msg;
  if (status == 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (status == 404) return 'Không tìm thấy dữ liệu.';
  if (error.type == DioExceptionType.connectionTimeout ||
      error.type == DioExceptionType.receiveTimeout ||
      error.type == DioExceptionType.sendTimeout) {
    return 'Kết nối hết thời gian chờ. Vui lòng thử lại.';
  }
  if (error.type == DioExceptionType.connectionError) {
    return 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.';
  }
  return 'Lỗi tải dữ liệu (${status ?? 'mạng'}). Vui lòng thử lại.';
}

/// Chạy request, đổi mọi lỗi thành [ApiFailure].
Future<T> guardApi<T>(Future<T> Function() run, String fallback) async {
  try {
    return await run();
  } on DioException catch (e) {
    throw ApiFailure(mapDioError(e));
  } on ApiFailure {
    rethrow;
  } catch (_) {
    throw ApiFailure(fallback);
  }
}

class VocabCard {
  final String id;
  final String word;
  final String ipa;
  final String pos;
  final String meaningVi;
  final String example;
  final String cefr;
  final DateTime? nextReviewAt;

  const VocabCard({
    required this.id,
    required this.word,
    required this.ipa,
    required this.pos,
    required this.meaningVi,
    required this.example,
    required this.cefr,
    this.nextReviewAt,
  });

  bool get isNew => nextReviewAt == null;

  factory VocabCard.fromJson(Map<String, dynamic> json) => VocabCard(
        id: '${json['id']}',
        word: json['word'] as String? ?? '',
        ipa: json['ipa'] as String? ?? '',
        pos: json['pos'] as String? ?? '',
        meaningVi: json['meaningVi'] as String? ?? '',
        example: json['example'] as String? ?? '',
        cefr: json['cefr'] as String? ?? '',
        nextReviewAt: DateTime.tryParse(json['nextReviewAt'] as String? ?? ''),
      );
}

class VocabDeck {
  final String id;
  final String title;
  final String topic;
  final int cardCount;
  final int dueCount;
  final int newCount;
  final List<VocabCard> cards;

  const VocabDeck({
    required this.id,
    required this.title,
    required this.topic,
    required this.cardCount,
    required this.dueCount,
    this.newCount = 0,
    this.cards = const [],
  });

  factory VocabDeck.fromJson(Map<String, dynamic> json) => VocabDeck(
        id: '${json['id']}',
        title: json['title'] as String? ?? '',
        topic: json['topic'] as String? ?? '',
        cardCount: (json['cardCount'] as num?)?.toInt() ?? 0,
        dueCount: (json['dueCount'] as num?)?.toInt() ?? 0,
        newCount: (json['newCount'] as num?)?.toInt() ?? 0,
        cards: (json['cards'] as List? ?? const [])
            .map((e) => VocabCard.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class VocabService {
  final Dio _dio;
  VocabService() : _dio = GetIt.I<Dio>();

  Future<List<VocabDeck>> fetchDecks() => guardApi(() async {
        final res = await _dio.get<Object?>('vocab/decks');
        return (unwrapData(res.data) as List)
            .map((e) => VocabDeck.fromJson(e as Map<String, dynamic>))
            .toList();
      }, 'Không thể tải danh sách bộ thẻ.');

  Future<VocabDeck> fetchDeck(String id) => guardApi(() async {
        final res = await _dio.get<Object?>('vocab/decks/$id');
        return VocabDeck.fromJson(unwrapData(res.data) as Map<String, dynamic>);
      }, 'Không thể tải bộ thẻ.');

  Future<VocabDeck> generateDeck({String? topic, required int count}) =>
      guardApi(() async {
        final res = await _dio.post<Object?>(
          'vocab/decks/generate',
          data: {
            if (topic != null && topic.isNotEmpty) 'topic': topic,
            'count': count,
          },
          // AI sinh thẻ chậm.
          options: Options(receiveTimeout: const Duration(minutes: 2)),
        );
        return VocabDeck.fromJson(unwrapData(res.data) as Map<String, dynamic>);
      }, 'Không thể tạo bộ thẻ.');

  /// `deckId == null`: thẻ đến hạn của mọi bộ.
  Future<List<VocabCard>> fetchDue({String? deckId, int limit = 50}) =>
      guardApi(() async {
        final res = await _dio.get<Object?>('vocab/due', queryParameters: {
          if (deckId != null) 'deckId': deckId,
          'limit': limit,
        });
        final map = unwrapData(res.data) as Map<String, dynamic>;
        return (map['cards'] as List? ?? const [])
            .map((e) => VocabCard.fromJson(e as Map<String, dynamic>))
            .toList();
      }, 'Không thể tải thẻ cần ôn.');

  /// Số thẻ đến hạn trên mọi bộ (`total` của GET /vocab/due).
  Future<int> fetchDueTotal() => guardApi(() async {
        final res =
            await _dio.get<Object?>('vocab/due', queryParameters: {'limit': 1});
        final map = unwrapData(res.data) as Map<String, dynamic>;
        return (map['total'] as num?)?.toInt() ?? 0;
      }, 'Không thể tải số thẻ cần ôn.');

  /// Trả về số ngày đến lần ôn tiếp theo.
  Future<int> review(String cardId, int grade) => guardApi(() async {
        final res = await _dio.post<Object?>('vocab/cards/$cardId/review',
            data: {'grade': grade});
        final map = unwrapData(res.data) as Map<String, dynamic>;
        return (map['interval'] as num?)?.toInt() ?? 0;
      }, 'Không thể lưu kết quả ôn.');
}
