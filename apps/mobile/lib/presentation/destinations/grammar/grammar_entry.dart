import 'dart:convert';

import 'package:flutter/services.dart';

List<GrammarEntry> grammarEntries = [];

Future<List<GrammarEntry>> loadGrammarFixtures() async {
  if (grammarEntries.isNotEmpty) {
    return grammarEntries;
  }
  final json = await rootBundle.loadString('test/fixtures/grammar.json');
  final values = jsonDecode(json) as List<dynamic>;
  grammarEntries = values.map((value) {
    final item = value as Map<String, dynamic>;
    return GrammarEntry(
      slug: item['slug'] as String,
      title: item['title'] as String,
      category: item['category'] as String,
      level: item['level'] as String,
      formula: item['formula'] as String,
      usage: item['usage'] as String,
      examples: (item['examples'] as List<dynamic>).cast<String>(),
      mistakes: (item['mistakes'] as List<dynamic>).cast<String>(),
    );
  }).toList();
  return grammarEntries;
}

class GrammarEntry {
  final String slug;
  final String title;
  final String category;
  final String level;
  final String formula;
  final String usage;
  final List<String> examples;
  final List<String> mistakes;

  const GrammarEntry({
    required this.slug,
    required this.title,
    required this.category,
    required this.level,
    required this.formula,
    required this.usage,
    required this.examples,
    required this.mistakes,
  });
}
