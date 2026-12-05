import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  framework: '@storybook/react-vite',
  staticDirs: ['../public'],
  // the side menu as in the first Pawprint: Welcome, the kit's page, the journey map, then each part's screens in step order, the building blocks last
  storySorts: [
    {
      order: [
        'Welcome',
        'Design kit',
        'Journeys',
        ['Journey map', 'Home', 'Walk', ['Walk', 'Walk summary', 'Walk history'], 'Profile', ['Profile', 'Edit profile'], 'Reminders', ['Map', 'Reminders', 'Add reminder', 'Reminder detail']],
        'Components'
      ]
    }
  ],
  // no "Get started" checklist: this Storybook is a demo, not a new project
  features: { sidebarOnboardingChecklist: false, menuOnboardingChecklist: false },
  addons: [
    '@storybook/addon-docs',
    {
      name: 'storybook-design-kit',
      options: {
        products: {
          share: true,
          reviewMode: true,
          content: true,
          screenSizes: true,
          layoutGuides: true,
          mode: true,
          accessibility: true,
          designCheck: true,
          edit: true,
          journey: true
        }
      }
    }
  ]
};

export default config;
