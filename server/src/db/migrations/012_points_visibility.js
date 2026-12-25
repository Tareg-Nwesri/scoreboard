// Settings: show points on the audience's leaderboard (public page + OBS) and on the
// "team on screen" card. Both start on. Plain columns, so SQLite only adds them.
export async function up(knex) {
  await knex.schema.alterTable('events', (t) => {
    t.boolean('show_board_points').notNullable().defaultTo(true);
    t.boolean('show_spot_points').notNullable().defaultTo(true);
  });
}

export async function down(knex) {
  await knex.schema.alterTable('events', (t) => {
    t.dropColumn('show_board_points');
    t.dropColumn('show_spot_points');
  });
}
