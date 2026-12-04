const SEVERITIES = ['INFO', 'WARNING', 'HIGH', 'CRITICAL'];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('incidents', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      rule_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'rules', key: 'id' },
      },
      service: { type: Sequelize.STRING, allowNull: false },
      severity: { type: Sequelize.ENUM(...SEVERITIES), allowNull: false },
      status: {
        type: Sequelize.ENUM('OPEN', 'ACKNOWLEDGED', 'RESOLVED'),
        allowNull: false,
        defaultValue: 'OPEN',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      acknowledged_at: { type: Sequelize.DATE, allowNull: true },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.sequelize.query(
      `CREATE UNIQUE INDEX uniq_active_incident ON incidents (rule_id, service) WHERE status <> 'RESOLVED'`,
    );
    await queryInterface.addIndex(
      'incidents',
      ['status', { name: 'created_at', order: 'DESC' }],
      { name: 'idx_incidents_status_created' },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('incidents');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_incidents_status"',
    );
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_incidents_severity"',
    );
  },
};
