const SEVERITIES = ['INFO', 'WARNING', 'HIGH', 'CRITICAL'];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rules', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      service: { type: Sequelize.STRING, allowNull: false },
      event_type: { type: Sequelize.STRING, allowNull: false },
      threshold_count: { type: Sequelize.INTEGER, allowNull: false },
      window_seconds: { type: Sequelize.INTEGER, allowNull: false },
      severity: { type: Sequelize.ENUM(...SEVERITIES), allowNull: false },
      enabled: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
    });
    await queryInterface.addConstraint('rules', {
      fields: ['service', 'event_type'],
      type: 'unique',
      name: 'uniq_rule_service_event',
    });
    await queryInterface.sequelize.query(
      'ALTER TABLE rules ADD CONSTRAINT rules_threshold_positive CHECK (threshold_count > 0)',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE rules ADD CONSTRAINT rules_window_positive CHECK (window_seconds > 0)',
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rules');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_rules_severity"',
    );
  },
};
