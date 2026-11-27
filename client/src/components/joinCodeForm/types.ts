export interface JoinCodeFormProps {
  roomId: string;
  error: string | null;
  onSubmit: (code: string) => void;
}
