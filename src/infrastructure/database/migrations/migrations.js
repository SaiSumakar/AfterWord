// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import m0000 from './20261130185557_peaceful_mister_sinister/migration.sql';
import m0001 from './20261206152258_add_search/migration.sql';
import m0002 from './20261211161200_add_note_kind/migration.sql';
import m0003 from './20261211191631_add_note_audio/migration.sql';

  export default {
    migrations: {
      "20261130185557_peaceful_mister_sinister": m0000,
"20261206152258_add_search": m0001,
"20261211161200_add_note_kind": m0002,
"20261211191631_add_note_audio": m0003
}
  }
  