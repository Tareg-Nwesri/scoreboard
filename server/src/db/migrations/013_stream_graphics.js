// Stream graphics (lower third, sponsors, line-ups, numbers, feature card): their content and which
// ones are showing, as JSON text on the event (see services/graphics.js). Also the broadcaster's logo
// beside the lower bar, and each team's people. Plain columns, so SQLite only adds them.
export async function up(knex) {
  await knex.schema.alterTable('events', (t) => {
    t.text('graphics').nullable();
    t.string('bug_logo_path', 200).nullable();
  });
  await knex.schema.alterTable('teams', (t) => {
    t.text('roster').nullable();
  });
}

export async function down(knex) {
  await knex.schema.alterTable('teams', (t) => {
    t.dropColumn('roster');
  });
  await knex.schema.alterTable('events', (t) => {
    t.dropColumn('graphics');
    t.dropColumn('bug_logo_path');
  });
}
