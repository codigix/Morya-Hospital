<%@ Application Language="C#" %>
<%@ Import Namespace="System.IO" %>
<%@ Import Namespace="System.Text.RegularExpressions" %>
<script runat="server">
// For /<slug>.html with no real file: if <slug> is in data/services.json or data/blogs.json, serve the shared
// service-details.html / blog-details.html (address bar keeps the clean URL, status 200). No per-page files.
bool InJson(string file, string slug) {
  string p = Server.MapPath("~/data/" + file);
  return File.Exists(p) && Regex.IsMatch(File.ReadAllText(p),
    "\"(slug|id)\"\\s*:\\s*\"" + Regex.Escape(slug) + "\"", RegexOptions.IgnoreCase);
}
void Application_BeginRequest(object sender, EventArgs e) {
  string path = Request.Path;
  Match m = Regex.Match(path, @"^/([^/]+)\.html$", RegexOptions.IgnoreCase);
  if (!m.Success || File.Exists(Server.MapPath(path))) return;
  string slug = m.Groups[1].Value;
  if (InJson("services.json", slug)) Context.RewritePath("~/service-details.html", false);
  else if (InJson("blogs.json", slug)) Context.RewritePath("~/blog-details.html", false);
}
</script>
