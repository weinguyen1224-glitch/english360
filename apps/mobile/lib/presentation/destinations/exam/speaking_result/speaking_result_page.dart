import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class SpeakingResultPage extends StatelessWidget {
  final String attemptId;
  const SpeakingResultPage({
    super.key,
    @PathParam('attemptId') required this.attemptId,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Kết quả Speaking', owner: 'Duy', task: 'D5');
  }
}
