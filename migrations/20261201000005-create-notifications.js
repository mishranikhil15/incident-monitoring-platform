module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notifications', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      incident_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'incidents', key: 'id' },
        onDelete: 'CASCADE',
      },
      status: {
        type: Sequelize.ENUM('PENDING', 'SENT'),
        allowNull: false,
        defaultValue: 'PENDING',
      },
      attempts: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      last_error: { type: Sequelize.TEXT, allowNull: true },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      delivered_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addConstraint('notifications', {
      fields: ['incident_id'],
      type: 'unique',
      name: 'uniq_notification_incident',
    });
    await queryInterface.sequelize.query(
      `CREATE INDEX idx_notifications_pending ON notifications (created_at) WHERE status = 'PENDING'`,
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('notifications');
    await queryInterface.sequelize.query(
      'DROP TYPE IF EXISTS "enum_notifications_status"',
    );
  },
};
