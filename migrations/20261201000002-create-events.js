const SEVERITIES = ['INFO', 'WARNING', 'HIGH', 'CRITICAL'];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('events', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      event_id: { type: Sequelize.STRING, allowNull: false },
      service: { type: Sequelize.STRING, allowNull: false },
      event_type: { type: Sequelize.STRING, allowNull: false },
      severity: { type: Sequelize.ENUM(...SEVERITIES), allowNull: false },
      message: { type: Sequelize.TEXT, allowNull: false },
      metadata: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      occurred_at: { type: Sequelize.DATE, allowNull: false },
      received_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
    });
    await queryInterface.addConstraint('events', {
      fields: ['event_id'],
      type: 'unique',
      name: 'uniq_event_id',
    });
    await queryInterface.addIndex(
      'events',
      ['service', 'event_type', 'occurred_at'],
      { name: 'idx_events_window' },
    );
    await queryInterface.addIndex('events', ['severity'], {
      name: 'idx_events_severity',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('events');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_events_severity"',
    );
  },
};
