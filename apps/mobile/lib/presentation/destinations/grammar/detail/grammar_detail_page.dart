import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class GrammarDetailPage extends StatelessWidget {
  final String slug;
  const GrammarDetailPage({
    super.key,
    @PathParam('slug') required this.slug,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Cấu trúc', owner: 'Doanh', task: 'O4');
  }
}
