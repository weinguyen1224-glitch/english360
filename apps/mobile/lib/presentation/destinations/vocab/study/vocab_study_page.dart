import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class VocabStudyPage extends StatelessWidget {
  final String deckId;
  const VocabStudyPage({
    super.key,
    @PathParam('deckId') required this.deckId,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Học thẻ', owner: 'Doanh', task: 'O2');
  }
}
