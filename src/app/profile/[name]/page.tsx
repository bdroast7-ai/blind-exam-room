import { notFound } from "next/navigation";

/**
 * Public name-based profiles exposed scores and learning history to anyone who
 * could guess a display name. Re-enable only after account-bound authorization
 * is implemented.
 */
export default function Profile() {
  notFound();
}
