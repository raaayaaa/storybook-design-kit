// Issues on a screen, shared by the products that check screens and the journey map that shows their number.
// Each check adds itself to the page; the map's hidden browser runs them all. No DOM, no Storybook import.

/** The kind of each issue on this screen, in the words the panel uses. */
export type IssueCheck = () => Promise<string[]>;

export const addIssueCheck = (check: IssueCheck) => {
  const page = globalThis as { __designKitIssues?: IssueCheck[] };
  (page.__designKitIssues ??= []).push(check);
};
