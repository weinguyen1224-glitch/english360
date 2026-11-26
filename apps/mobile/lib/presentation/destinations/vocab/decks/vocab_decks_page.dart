import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class VocabDecksPage extends StatelessWidget {
  const VocabDecksPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Từ vựng', owner: 'Doanh', task: 'O2');
  }
}
