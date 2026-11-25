import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class GrammarListPage extends StatelessWidget {
  const GrammarListPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Ngữ pháp', owner: 'Doanh', task: 'O4');
  }
}
