import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class ListeningPage extends StatelessWidget {
  final String testId;
  const ListeningPage({
    super.key,
    @PathParam('testId') required this.testId,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Listening', owner: 'Đăng', task: 'A3');
  }
}
