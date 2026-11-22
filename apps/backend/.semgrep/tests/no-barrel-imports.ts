// ruleid: no-explicit-barrel-import
import { a } from "@config/index";
// ruleid: no-barrel-import-src-config
import { b } from "src/config";
// ruleid: no-barrel-import-src-common
import { c } from "../common";
// ok: no-explicit-barrel-import, no-barrel-import-src-config, no-barrel-import-src-common
import { d } from "@config/entity/base-entity";
