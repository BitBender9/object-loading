/**
 * Compiles two shaders, links them together, looks up their uniform locations,
 * and returns the result. Reports any shader errors to the console.
 */
function compile(vs_source, fs_source)
{
    const vs = gl.createShader(gl.VERTEX_SHADER)
    gl.shaderSource(vs, vs_source)
    gl.compileShader(vs)
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS))
    {
        console.error(gl.getShaderInfoLog(vs))
        throw Error("Vertex shader compilation failed")
    }

    const fs = gl.createShader(gl.FRAGMENT_SHADER)
    gl.shaderSource(fs, fs_source)
    gl.compileShader(fs)
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS))
    {
        console.error(gl.getShaderInfoLog(fs))
        throw Error("Fragment shader compilation failed")
    }

    const program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    {
        console.error(gl.getProgramInfoLog(program))
        throw Error("Linking failed")
    }

    const uniforms = {}
    for(let i=0; i<gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i+=1)
    {
        let info = gl.getActiveUniform(program, i)
        uniforms[info.name] = gl.getUniformLocation(program, info.name)
    }
    program.uniforms = uniforms

    return program
}

async function loadText(path)
{
    const res = await fetch(path)
    if (!res.ok)
    {
        throw Error('Failed to load ' + path + ' (open this page via http://localhost, not as a file)')
    }
    return res.text()
}

async function loadTextFirst(paths)
{
    for(const path of paths)
    {
        try { return await loadText(path) }
        catch (e) { /* try the next candidate */ }
    }
    throw Error('Could not load any of: ' + paths.join(', '))
}

function isPowerOf2(value)
{
    return (value & (value - 1)) === 0
}

function loadTexture(gl, url, slot, handlers)
{
    if (slot === undefined) slot = 0
    if (handlers === undefined) handlers = {}

    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, texture)

    // Placeholder pixel until the image finishes loading (MDN).
    const level = 0
    const internalFormat = gl.RGBA
    const width = 1
    const height = 1
    const border = 0
    const srcFormat = gl.RGBA
    const srcType = gl.UNSIGNED_BYTE
    const pixel = new Uint8Array([0, 0, 255, 255]) // opaque blue
    gl.texImage2D(
        gl.TEXTURE_2D,
        level,
        internalFormat,
        width,
        height,
        border,
        srcFormat,
        srcType,
        pixel,
    )

    const image = new Image()
    image.crossOrigin = 'anonymous' // CS 418 textures guide
    image.addEventListener('load', () => {
        gl.activeTexture(gl.TEXTURE0 + slot)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(
            gl.TEXTURE_2D,
            level,
            internalFormat,
            srcFormat,
            srcType,
            image,
        )

        // CS 418: wrap + filter, then mipmaps after texImage2D.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

        if (isPowerOf2(image.width) && isPowerOf2(image.height))
        {
            gl.generateMipmap(gl.TEXTURE_2D)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        }
        else
        {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        }

        if (handlers.onLoad) handlers.onLoad()
    })
    image.addEventListener('error', () => {
        if (handlers.onError) handlers.onError()
    })
    image.src = url

    return texture
}

/**
 * Like loadTexture, but tries each url in order until one loads.
 * Calls onLoad(texture) on success or onError() if every url fails.
 */
function loadTextureFirst(gl, urls, slot, onLoad, onError, i)
{
    if (i === undefined) i = 0
    const texture = loadTexture(gl, urls[i], slot, {
        onLoad: () => onLoad(texture),
        onError: () => {
            if (i + 1 < urls.length) loadTextureFirst(gl, urls, slot, onLoad, onError, i + 1)
            else onError()
        },
    })
}
