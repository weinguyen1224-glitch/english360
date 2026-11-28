import 'package:flutter_dotenv/flutter_dotenv.dart';

import 'app.dart';
import 'flavors/flavor_config.dart';

void main() async {
  const flavor = String.fromEnvironment("flavor", defaultValue: "dev");
  const backendBaseUrl = String.fromEnvironment('BACKEND_BASE_URL');

  try {
    await dotenv.load(fileName: getEnvFileName(flavor));
  } catch (_) {
    dotenv.testLoad(fileInput: '');
  }

  if (backendBaseUrl.isNotEmpty) {
    dotenv.env['BACKEND_BASE_URL'] = backendBaseUrl;
  }

  FlavorConfig.initialize(flavorString: flavor);
  startApp();
}

String getEnvFileName(String flavor) {
  switch (flavor) {
    case "prod":
      return ".env";
    case "qa":
      return ".env.qa";
    default:
      return ".env.dev";
  }
}
