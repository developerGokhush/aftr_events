export type FormResult = { message?: string; error?: string };

export type CustomerSignInResult = {
  email?: string;
  challenge?: string;
  error?: string;
  message?: string;
  signedIn?: boolean;
};
