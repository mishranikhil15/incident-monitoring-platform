module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('incident_events', {
      incident_id: {
        type: Sequelize.BIGINT,
        primaryKey: true,
        allowNull: false,
        references: { model: 'incidents', key: 'id' },
        onDelete: 'CASCADE',
      },
      event_id: {
        type: Sequelize.BIGINT,
        primaryKey: true,
        allowNull: false,
        references: { model: 'events', key: 'id' },
        onDelete: 'CASCADE',
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('incident_events');
  },
};
