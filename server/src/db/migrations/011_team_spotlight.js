// "Team on screen": the operator picks one team and OBS shows its card (logo, name, today's rank).
// Plain column (no foreign key) so SQLite only adds it and never rebuilds the events table.
export async function up(knex) {
  await knex.schema.alterTable('events', (t) => {
    t.integer('spotlight_team_id').nullable();
  });
}

export async function down(knex) {
  await knex.schema.alterTable('events', (t) => {
    t.dropColumn('spotlight_team_id');
  });
}
