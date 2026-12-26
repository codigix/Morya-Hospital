<%@ Page Language="C#" %>
<%@ Import Namespace="System.IO" %>
<%@ Import Namespace="System.Text.RegularExpressions" %>
<script runat="server">
// IIS runs this for any 404 (see web.config). If the address is /<slug>.html and <slug> exists in
// data/blogs.json or data/services.json, it returns the shared blog/service page with status 200
// (the browser keeps the clean URL). Anything else stays a real 404. No per-page files needed.
bool InJson(string file, string slug) {
  string path = Server.MapPath("~/data/" + file);
  if (!File.Exists(path)) return false;
  return Regex.IsMatch(File.ReadAllText(path), "\"(slug|id)\"\\s*:\\s*\"" + Regex.Escape(slug) + "\"", RegexOptions.IgnoreCase);
}
void Page_Load(object sender, EventArgs e) {
  string url = Request.ServerVariables["HTTP_X_ORIGINAL_URL"];
  if (string.IsNullOrEmpty(url)) url = Request.RawUrl;
  int q = url.IndexOf('?'); if (q >= 0) url = url.Substring(0, q);
  Match m = Regex.Match(Server.UrlDecode(url), @"^/([^/]+)\.html$", RegexOptions.IgnoreCase);
  string page = null;
  if (m.Success) {
    string slug = m.Groups[1].Value;
    if (InJson("services.json", slug)) page = "service-details.html";
    else if (InJson("blogs.json", slug)) page = "blog-details.html";
  }
  Response.Clear();
  Response.TrySkipIisCustomErrors = true;
  if (page != null) {
    Response.StatusCode = 200;
    Response.ContentType = "text/html; charset=utf-8";
    // canonical / og:url placeholders -> the real page URL (also visible to crawlers that skip JavaScript)
    string html = File.ReadAllText(Server.MapPath("~/" + page), System.Text.Encoding.UTF8);
    string real = Request.Url.GetLeftPart(UriPartial.Authority) + "/" + m.Groups[1].Value + ".html";
    html = html.Replace("https://morayamultispecialitycharitablehospital.com/blog-details.html", real)
               .Replace("id=\"metaCanonical\" href=\"\"", "id=\"metaCanonical\" href=\"" + real + "\"")
               .Replace("id=\"ogUrl\" content=\"\"", "id=\"ogUrl\" content=\"" + real + "\"");
    Response.Write(html);
  } else {
    Response.StatusCode = 404;
    Response.ContentType = "text/html; charset=utf-8";
    Response.Write("<h1>404 - Page not found</h1><p><a href=\"/\">Go to home page</a></p>");
  }
  Response.End();
}
</script>
