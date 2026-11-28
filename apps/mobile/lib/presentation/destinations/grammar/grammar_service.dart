import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:get_it/get_it.dart';

class GrammarSummary {
  final String slug;
  final String title;
  final String group;

  const GrammarSummary(
      {required this.slug, required this.title, required this.group});

  factory GrammarSummary.fromJson(Map<String, dynamic> json) => GrammarSummary(
        slug: json['slug'] as String? ?? '',
        title: json['title'] as String? ?? '',
        group: json['group'] as String? ?? 'Khác',
      );
}

class GrammarDetail extends GrammarSummary {
  final String formula;
  final String usage;
  final List<String> examples;
  final List<String> commonMistakes;
  final List<String> suggestedQuestions;

  const GrammarDetail({
    required super.slug,
    required super.title,
    required super.group,
    required this.formula,
    required this.usage,
    required this.examples,
    required this.commonMistakes,
    required this.suggestedQuestions,
  });

  static List<String> _strings(Object? v) =>
      (v as List? ?? const []).map((e) => '$e').toList();

  factory GrammarDetail.fromJson(Map<String, dynamic> json) => GrammarDetail(
        slug: json['slug'] as String? ?? '',
        title: json['title'] as String? ?? '',
        group: json['group'] as String? ?? '',
        formula: json['formula'] as String? ?? '',
        usage: json['usage'] as String? ?? '',
        examples: _strings(json['examples']),
        commonMistakes: _strings(json['commonMistakes']),
        suggestedQuestions: _strings(json['suggestedQuestions']),
      );
}

class GrammarService {
  final Dio _dio;
  GrammarService() : _dio = GetIt.I<Dio>();

  Future<List<GrammarSummary>> search({String? q}) => guardApi(() async {
        final res = await _dio.get<Object?>('grammar', queryParameters: {
          if (q != null && q.isNotEmpty) 'q': q,
        });
        return (unwrapData(res.data) as List)
            .map((e) => GrammarSummary.fromJson(e as Map<String, dynamic>))
            .toList();
      }, 'Không thể tải danh sách ngữ pháp.');

  Future<GrammarDetail> detail(String slug) => guardApi(() async {
        final res = await _dio.get<Object?>('grammar/$slug');
        return GrammarDetail.fromJson(
            unwrapData(res.data) as Map<String, dynamic>);
      }, 'Không thể tải cấu trúc ngữ pháp.');
}
