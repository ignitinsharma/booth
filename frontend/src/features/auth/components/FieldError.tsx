type Props = { id: string; message?: string };

export function FieldError({ id, message }: Props) {
  return message ? <p id={id} role="alert" className="text-xs text-danger">{message}</p> : null;
}
