const initialRules = [
  {
    service: 'payment-service',
    event_type: 'PAYMENT_FAILURE',
    threshold_count: 5,
    window_seconds: 60,
    severity: 'CRITICAL',
  },
  {
    service: 'authentication-service',
    event_type: 'LOGIN_FAILURE',
    threshold_count: 10,
    window_seconds: 60,
    severity: 'HIGH',
  },
  {
    service: 'api-service',
    event_type: 'HIGH_LATENCY',
    threshold_count: 5,
    window_seconds: 60,
    severity: 'WARNING',
  },
];

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    await queryInterface.bulkInsert(
      'rules',
      initialRules.map(rule => ({
        ...rule,
        enabled: true,
        created_at: now,
        updated_at: now,
      })),
      { ignoreDuplicates: true }, // seeders are not tracked; keep re-runs safe
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('rules', {
      service: initialRules.map(rule => rule.service),
    });
  },
};
