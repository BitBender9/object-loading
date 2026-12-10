#version 300 es
precision highp float;
uniform vec3 lightdir;
uniform vec3 lightcolor;
out vec4 fragColor;
in vec3 vnormal;
in vec3 vpos;
in vec3 vcolor;
void main()
{
    // View space: eye at the origin, so V points from the surface toward the eye
    vec3 n = normalize(vnormal);
    vec3 L = normalize(lightdir);
    vec3 V = normalize(-vpos);
    vec3 H = normalize(L + V);
    float ndotl = max(dot(n, L), 0.0);
    float blinn = pow(max(dot(n, H), 0.0), 100.0) * step(0.0, dot(n, L));
    // Ambient is high enough that dark vertex colors (e.g. cow blues) stay visible
    fragColor = vec4(
        vcolor * lightcolor * (0.35 + 0.65 * ndotl)
        + lightcolor * 0.45 * blinn
    , 1.0);
}
