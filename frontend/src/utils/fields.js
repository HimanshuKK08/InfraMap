// Form fields used on more than one page. The limits match the backend
// validators, which check the values again.

const nameField = (label) => ({
  name: 'name',
  label,
  required: true,
  minLength: 2,
  maxLength: 100,
});
const descriptionField = (maxLength) => ({
  name: 'description',
  label: 'Description',
  type: 'textarea',
  maxLength,
});

export const ORGANIZATION_FIELDS = [
  nameField('Organization name'),
  descriptionField(500),
];

export const HEAD_EMAIL_FIELD = {
  name: 'headEmail',
  label: 'Organization Head email',
  type: 'email',
  required: true,
  maxLength: 254,
};

export const PROJECT_FIELDS = [
  nameField('Project name'),
  descriptionField(1000),
  {
    name: 'repositoryUrl',
    label: 'Repository URL',
    type: 'url',
    maxLength: 500,
    help: 'Starts with http:// or https://',
  },
];

export const TEAM_FIELDS = [nameField('Team name'), descriptionField(500)];

// For choosing one of these people ({ id, name, email }).
export function userField(label, users) {
  return {
    name: 'userId',
    label,
    type: 'select',
    required: true,
    options: [
      { value: '', label: 'Choose a person' },
      ...users.map(({ id, name, email }) => ({
        value: id,
        label: `${name} (${email})`,
      })),
    ],
  };
}
