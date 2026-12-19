const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

/** `content` is HTML. Escape everything in it that does not come from the code. */
export const emailLayout = (content: string, width: number) => `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f2f3fa;font-family:Arial,Helvetica,sans-serif;color:#11142b">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${width}px;background:#ffffff;border-radius:20px">
            <tr>
              <td style="padding:32px">
                <p style="margin:0;font-size:20px;font-weight:bold">Intervu</p>
                ${content}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
