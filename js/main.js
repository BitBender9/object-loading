
const LIGHT_DIR = normalize([1, 1, 1])
const LIGHT_COLOR = [1, 1, 1]
const SPIN_RADIANS_PER_SECOND = 0.6

async function setup()
{
    window.gl = document.querySelector('canvas').getContext('webgl2')
    const [colorVs, colorFs, texVs, texFs] = await Promise.all([
        loadText('glsl/color_vertex.glsl'),
        loadText('glsl/color_fragment.glsl'),
        loadText('glsl/texture_vertex.glsl'),
        loadText('glsl/texture_fragment.glsl'),
    ])
    window.colorProgram = compile(colorVs, colorFs)
    window.textureProgram = compile(texVs, texFs)
    gl.enable(gl.DEPTH_TEST)

    window.geom = null            // nothing is drawn until an OBJ is loaded
    window.texture = null
    window.textureReady = false
    window.loadId = 0

    document.querySelector('#submit').addEventListener('click', onLoadClick)
    window.addEventListener('resize', fillScreen)
    fillScreen()
    tick(0)
}

function fillScreen()
{
    const canvas = document.querySelector('canvas')
    document.body.style.margin = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.width = canvas.clientWidth
    canvas.height = canvas.clientHeight
    canvas.style.width = ''
    canvas.style.height = ''
    gl.viewport(0, 0, canvas.width, canvas.height)
    window.p = m4perspNegZ(0.1, 10, 1.0, canvas.width, canvas.height)
}

function candidates(name, folder)
{
    if (/^(https?:\/\/|\/)/i.test(name) || name.startsWith(folder + '/')) return [name]
    return [name, folder + '/' + name]
}

async function onLoadClick()
{
    const objPath = document.querySelector('#objpath').value.trim()
    const imagePath = document.querySelector('#imagepath').value.trim()
    const thisLoad = ++window.loadId

    // Any previous texture is dropped; an empty image field means the color shader
    window.texture = null
    window.textureReady = false

    if (imagePath !== '')
    {
        loadTextureFirst(gl, candidates(imagePath, 'images'), 0,
            (tex) => {
                if (thisLoad !== window.loadId) return
                window.texture = tex
                window.textureReady = true
            },
            () => console.error('Could not load image ' + imagePath)
        )
    }

    try
    {
        const text = await loadTextFirst(candidates(objPath, 'obj'))
        if (thisLoad !== window.loadId) return
        window.geom = setupModel(parseOBJ(text))
    }
    catch (e)
    {
        console.error('Could not load ' + objPath + ': ' + e.message)
        if (thisLoad === window.loadId) window.geom = null
    }
}

function draw(seconds)
{
    gl.clearColor(1, 1, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    if (!window.geom) return

    gl.bindVertexArray(geom.vao)

    // tip by -π/2 about X, then spin about Y under a fixed light.
    const model = m4mul(
        m4rotY(seconds * SPIN_RADIANS_PER_SECOND),
        m4rotX(-Math.PI / 2),
        geom.fit,
    )
    const view = m4view([0, 0.8, 2.5], [0, 0, 0], [0, 1, 0])
    const mv = m4mul(view, model)

    const program = (textureReady && texture) ? textureProgram : colorProgram
    gl.useProgram(program)
    if (program === textureProgram)
    {
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(program.uniforms.image, 0)
    }
    gl.uniform3fv(program.uniforms.lightdir, LIGHT_DIR)
    gl.uniform3fv(program.uniforms.lightcolor, LIGHT_COLOR)
    gl.uniformMatrix4fv(program.uniforms.mv, false, mv)
    gl.uniformMatrix4fv(program.uniforms.p, false, p)

    gl.drawElements(geom.mode, geom.count, geom.type, 0)
}

function tick(milliseconds)
{
    const seconds = milliseconds / 1000
    draw(seconds)
    requestAnimationFrame(tick)
}

window.addEventListener('load', setup)
